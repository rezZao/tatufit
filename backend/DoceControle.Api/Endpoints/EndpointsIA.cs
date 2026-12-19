using System.Security.Claims;
using System.Text.Json;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Servicos;
using DoceControle.Api.Servicos.IA;
using MongoDB.Driver;

namespace DoceControle.Api.Endpoints;

public static partial class EndpointsIA
{
    private const int MaxCaracteresDescricao = 600;
    private const int MaxBytesFoto = 4 * 1024 * 1024;

    public static void MapIA(this RouteGroupBuilder api)
    {
        var g = api.MapGroup("/ia");
        g.MapPost("/sugestoes/texto", SugerirRefeicaoPorTexto);
        g.MapPost("/sugestoes/foto", SugerirRefeicaoPorFoto);
        g.MapPost("/sugestoes/{id:int}/responder", ResponderSugestao);
        g.MapDelete("/sugestoes/{id:int}", Descartar);
        g.MapPost("/alimentos/texto", EstimarAlimentoPorTexto);
        g.MapPost("/alimentos/foto", EstimarAlimentoPorFoto);
        g.MapPost("/plano-alimentar", LerPlanoAlimentar);
    }

    // Regras comuns a todo uso da IA

    private sealed record Autorizacao(Usuario Usuario, DateOnly Dia, int? Limite, int Usados)
    {
        public int? Restantes => Limite is { } limite ? Math.Max(0, limite - Usados) : null;
    }

    private static async Task<(Autorizacao? Autorizacao, IResult? Erro)> AutorizarAsync(
        ClaimsPrincipal principal, BancoDeDados db, IServicoIA ia, IConfiguration config, bool exigePremium, CancellationToken ct)
    {
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstAsync(ct);

        if (!ia.Configurada)
            return (null, Erro.Status(503, "A IA ainda não foi configurada neste servidor. Você pode registrar manualmente.", "ia_nao_configurada"));

        if (usuario.ConsentimentoGroqEm is null)
            return (null, Erro.Status(403, "Ative o consentimento para o uso da IA na sua conta.", "sem_consentimento_ia"));

        if (exigePremium && usuario.Plano != Plano.Premium)
            return (null, Erro.Status(403, "O registro por foto faz parte do plano premium.", "premium_necessario"));

        var hoje = Formatos.Hoje();
        var limite = Sessao.LimiteDiarioIA(config, usuario.Plano);
        // O uso é reservado antes da chamada. Pedidos simultâneos não ultrapassam o limite.
        var usados = await db.ReservarUsoIAAsync(usuario.Id, hoje, limite, ct);
        if (usados is null)
            return (null, Erro.Status(429, "Você atingiu o limite de usos da IA por hoje. O registro manual continua disponível.", "limite_diario"));

        return (new Autorizacao(usuario, hoje, limite, usados.Value), null);
    }

    // A IA não respondeu: o uso reservado volta para a cota.
    private static Task DevolverUsoAsync(BancoDeDados db, Autorizacao autorizacao) =>
        db.DevolverUsoIAAsync(autorizacao.Usuario.Id, autorizacao.Dia);

    private static async Task<(T? Resultado, IResult? Erro)> ChamarIAAsync<T>(
        BancoDeDados db, Autorizacao autorizacao, Func<Task<T>> chamada, Func<IAIndisponivelException, IResult> falha)
    {
        try
        {
            return (await chamada(), null);
        }
        catch (IAIndisponivelException ex)
        {
            await DevolverUsoAsync(db, autorizacao);
            return (default, falha(ex));
        }
        catch
        {
            await DevolverUsoAsync(db, autorizacao);
            throw;
        }
    }

    private static IResult Falha(IAIndisponivelException ex) =>
        Erro.Status(503, ex.Message + " Você pode registrar manualmente.", "ia_indisponivel");

    private static bool TentarLerFoto(string? base64, out byte[] foto, out IResult? erro)
    {
        foto = [];
        erro = null;
        try
        {
            var bytes = Convert.FromBase64String(base64 ?? "");
            if (bytes.Length is 0 or > MaxBytesFoto)
            {
                erro = Erro.Invalido("A foto está vazia ou é grande demais.");
                return false;
            }
            foto = LimpadorDeFoto.RemoverMetadados(bytes);
            return true;
        }
        catch (Exception ex) when (ex is FormatException or InvalidDataException)
        {
            erro = Erro.Invalido("Não foi possível ler a foto. Envie uma imagem JPEG.");
            return false;
        }
    }

    private static async Task<List<Alimento>> AlimentosDoUsuarioAsync(BancoDeDados db, int usuarioId, CancellationToken ct) =>
        await db.Alimentos
            .Find(a => a.UsuarioId == null || a.UsuarioId == usuarioId)
            .SortBy(a => a.Ordem).ThenBy(a => a.Id)
            .ToListAsync(ct);

    // Refeição

    private static async Task<IResult> SugerirRefeicaoPorTexto(
        SugestaoTextoReq req, ClaimsPrincipal principal, BancoDeDados db, IServicoIA ia, IConfiguration config, CancellationToken ct)
    {
        var descricao = req.Descricao?.Trim() ?? "";
        if (descricao.Length is < 2 or > MaxCaracteresDescricao)
            return Erro.Invalido($"Descreva a refeição em até {MaxCaracteresDescricao} letras.");

        return await SugerirRefeicaoAsync(
            principal, db, ia, config, EntradaIA.Texto, exigePremium: false, req.Acrescentar,
            alimentos => ia.IdentificarPorTextoAsync(descricao, alimentos, ct), ct);
    }

    private static async Task<IResult> SugerirRefeicaoPorFoto(
        SugestaoFotoReq req, ClaimsPrincipal principal, BancoDeDados db, IServicoIA ia, IConfiguration config, CancellationToken ct)
    {
        var descricao = req.Descricao?.Trim();
        if (descricao?.Length > MaxCaracteresDescricao) return Erro.Invalido("Use até 600 caracteres na descrição.");
        var uid = principal.UsuarioId();
        var plano = await db.Usuarios.Find(u => u.Id == uid).Project(u => u.Plano).FirstAsync(ct);
        if (plano != Plano.Premium)
            return Erro.Status(403, "O registro por foto faz parte do plano premium.", "premium_necessario");
        if (!TentarLerFoto(req.ImagemBase64, out var foto, out var erro)) return erro!;

        return await SugerirRefeicaoAsync(
            principal, db, ia, config, EntradaIA.Foto, exigePremium: true, req.Acrescentar,
            alimentos => ia.IdentificarPorFotoAsync(foto, descricao, alimentos, ct), ct);
    }

    private static async Task<IResult> SugerirRefeicaoAsync(
        ClaimsPrincipal principal, BancoDeDados db, IServicoIA ia, IConfiguration config, EntradaIA entrada, bool exigePremium,
        int? acrescentar, Func<IReadOnlyList<Alimento>, Task<ResultadoIA>> identificar, CancellationToken ct)
    {
        var uid = principal.UsuarioId();
        SugestaoIA? anterior = null;
        if (acrescentar is { } anteriorId)
        {
            anterior = await db.SugestoesIA
                .Find(s => s.Id == anteriorId && s.UsuarioId == uid && !s.Confirmada).FirstOrDefaultAsync(ct);
            if (anterior is null) return SugestaoInvalida();
        }
        var (autorizacao, negado) = await AutorizarAsync(principal, db, ia, config, exigePremium, ct);
        if (negado is not null) return negado;
        var usuario = autorizacao!.Usuario;

        List<Alimento> alimentos = [];
        var (resultado, falhou) = await ChamarIAAsync(db, autorizacao, async () =>
        {
            alimentos = await AlimentosDoUsuarioAsync(db, usuario.Id, ct);
            return await identificar(alimentos);
        }, Falha);
        if (falhou is not null) return falhou;

        var porNome = alimentos.GroupBy(a => a.NomeBusca).ToDictionary(g => g.Key, g => g.First());
        var itens = resultado!.Itens
            .Where(i => !string.IsNullOrWhiteSpace(i.Descricao))
            .Take(25)
            .Select(i => ConverterItem(i, porNome))
            .ToList();

        var restantes = autorizacao.Restantes;

        var registro = itens.Select(ParaRegistro).ToList();
        // Uma descrição nova pode acrescentar itens à sugestão pendente, que guarda o conjunto todo.
        if (anterior is not null)
        {
            registro = [.. JsonSerializer.Deserialize<List<ItemRegistrado>>(anterior.ItensJson) ?? [], .. registro];
            var retirada = await db.SugestoesIA.DeleteOneAsync(s => s.Id == anterior.Id && s.UsuarioId == uid &&
                !s.Confirmada && s.ItensJson == anterior.ItensJson, ct);
            if (retirada.DeletedCount == 0) return SugestaoInvalida();
        }
        else
        {
            // Só uma sugestão pendente por usuário; as anteriores não confirmadas são descartadas.
            await db.SugestoesIA.DeleteManyAsync(s => s.UsuarioId == usuario.Id && !s.Confirmada, ct);
        }
        var sugestao = new SugestaoIA
        {
            Id = await db.ProximoIdAsync(db.SugestoesIA, ct),
            UsuarioId = usuario.Id,
            Entrada = entrada,
            CriadaEm = DateTime.Now,
            ItensJson = JsonSerializer.Serialize(registro),
        };
        await db.SugestoesIA.InsertOneAsync(sugestao, cancellationToken: ct);

        return Results.Ok(new SugestaoDto(sugestao.Id, entrada, itens, restantes));
    }

    private static ItemSugeridoDto ConverterItem(ItemIdentificado i, Dictionary<string, Alimento> porNome)
    {
        var quantidade = double.IsFinite(i.QuantidadeG) ? Math.Clamp(Math.Round(i.QuantidadeG), 0, 5000) : 0;
        var alimento = i.AlimentoBase is { } nome ? porNome.GetValueOrDefault(Regras.Normalizar(nome)) : null;
        var proposta = alimento is null ? PropostaDoItem(i) : null;
        // A IA deu ao alimento novo o nome de um que já existe: usa o existente.
        if (proposta is not null && porNome.GetValueOrDefault(Regras.Normalizar(proposta.Nome)) is { } existente)
        {
            alimento = existente;
            proposta = null;
        }
        return alimento is null
            ? new ItemSugeridoDto(i.Descricao.Trim(), quantidade, null, null, null, null, proposta)
            : new ItemSugeridoDto(
                i.Descricao.Trim(), quantidade, alimento.ParaDto(),
                Regras.Arredondar(Regras.Nutriente(quantidade, alimento.CarboPor100g)),
                Regras.Arredondar(Regras.Nutriente(quantidade, alimento.ProteinaPor100g)),
                Regras.Arredondar(Regras.Nutriente(quantidade, alimento.GorduraPor100g)),
                Fibra: alimento.FibraPor100g is { } fibra ? Regras.Arredondar(Regras.Nutriente(quantidade, fibra)) : null);
    }

    // Alimento fora do catálogo: valores típicos estimados pela IA. Valores impossíveis não viram proposta.
    private static PropostaAlimentoDto? PropostaDoItem(ItemIdentificado i)
    {
        if (i.CarboPor100g is not { } carbo || i.ProteinaPor100g is not { } proteina || i.GorduraPor100g is not { } gordura)
            return null;
        var nome = Limpo(string.IsNullOrWhiteSpace(i.NomeNovo) ? i.Descricao : i.NomeNovo, 80);
        carbo = Math.Round(carbo, 1);
        proteina = Math.Round(proteina, 1);
        gordura = Math.Round(gordura, 1);
        var porcaoValida = i.PorcaoPadraoG is { } g && double.IsFinite(g) && g is > 0 and <= 2000;
        var porcao = porcaoValida ? Math.Round(i.PorcaoPadraoG!.Value, 1) : 100;
        var medida = porcaoValida ? Limpo(i.PorcaoDescricao, 40, "1 porção") : "100 g";
        if (Regras.ValidarAlimento(nome, carbo, proteina, gordura, porcao, medida, null) is not null) return null;
        return new PropostaAlimentoDto(
            nome, Limpo(i.Categoria, 40, "Outros"), carbo, proteina, gordura, porcao, medida, OrigemAlimento.IA, null,
            "Valores típicos estimados pela IA, sem leitura de rótulo. Confira antes de gravar.", null,
            i.FibraPor100g is >= 0 and <= 100 ? i.FibraPor100g : null);
    }

    private static async Task<IResult> Descartar(int id, int? manter, ClaimsPrincipal principal, BancoDeDados db)
    {
        var usuarioId = principal.UsuarioId();
        if (manter is > 0)
        {
            var atual = await db.SugestoesIA.Find(s => s.Id == id && s.UsuarioId == usuarioId && !s.Confirmada).FirstOrDefaultAsync();
            if (atual is null) return SugestaoInvalida();
            var itens = JsonSerializer.Deserialize<List<ItemRegistrado>>(atual.ItensJson)!;
            if (manter > itens.Count) return SugestaoInvalida();
            if (!await AtualizarPendente(db, atual, itens.Take(manter.Value))) return SugestaoInvalida();
            return Results.Ok();
        }
        if (manter < 0) return Erro.Invalido("Quantidade inválida.");
        await db.SugestoesIA.DeleteOneAsync(s => s.Id == id && s.UsuarioId == usuarioId && !s.Confirmada);
        return Results.Ok();
    }

    // Alimento novo

    private static string ComEstimativa(string descricao, EstimativaAnterior? anterior) =>
        anterior is null ? descricao :
        "Corrija a estimativa de um único alimento conforme a mensagem. Preserve os dados não afetados, inclusive os do rótulo. " +
        "Se o alimento mudou, recalcule os valores. " + JsonSerializer.Serialize(new { anterior, mensagem = descricao });

    private static bool ContextoInvalido(EstimativaAnterior? anterior) =>
        anterior is not null && (anterior.Nome is not { Length: >= 1 and <= 80 } ||
            anterior.Categoria is not { Length: <= 40 } || anterior.PorcaoDescricao is not { Length: <= 40 } ||
            !double.IsFinite(anterior.PorcaoPadraoG) || anterior.PorcaoPadraoG is <= 0 or > 2000 ||
            anterior.CarboPor100g is < 0 or > 100 || anterior.ProteinaPor100g is < 0 or > 100 ||
            anterior.GorduraPor100g is < 0 or > 100 || anterior.FibraPor100g is < 0 or > 100 ||
            anterior.CaloriasPor100g is < 0 or > 1000);

    private static async Task<IResult> EstimarAlimentoPorTexto(
        SugestaoAlimentoTextoReq req, ClaimsPrincipal principal, BancoDeDados db, IServicoIA ia, IConfiguration config,
        CancellationToken ct)
    {
        var descricao = req.Descricao?.Trim() ?? "";
        if (descricao.Length is < 2 or > MaxCaracteresDescricao)
            return Erro.Invalido($"Descreva o alimento em até {MaxCaracteresDescricao} letras.");

        if (ContextoInvalido(req.Anterior)) return Erro.Invalido("Confira a estimativa anterior.");
        return await EstimarAlimentoAsync(principal, db, ia, config, exigePremium: false,
            () => ia.EstimarAlimentoPorTextoAsync(ComEstimativa(descricao, req.Anterior), ct), ct);
    }

    private static async Task<IResult> EstimarAlimentoPorFoto(
        SugestaoAlimentoFotoReq req, ClaimsPrincipal principal, BancoDeDados db, IServicoIA ia, IConfiguration config,
        CancellationToken ct)
    {
        var uid = principal.UsuarioId();
        var plano = await db.Usuarios.Find(u => u.Id == uid).Project(u => u.Plano).FirstAsync(ct);
        if (plano != Plano.Premium)
            return Erro.Status(403, "O cadastro de alimentos por foto faz parte do plano premium.", "premium_necessario");
        if (!TentarLerFoto(req.ImagemBase64, out var foto, out var erro)) return erro!;
        var dica = req.Descricao?.Trim();
        if (dica?.Length > MaxCaracteresDescricao) return Erro.Invalido($"Use até {MaxCaracteresDescricao} letras na descrição.");

        if (ContextoInvalido(req.Anterior)) return Erro.Invalido("Confira a estimativa anterior.");
        return await EstimarAlimentoAsync(principal, db, ia, config, exigePremium: true,
            () => ia.EstimarAlimentoPorFotoAsync(foto, ComEstimativa(dica ?? "", req.Anterior), ct), ct);
    }

    private static async Task<IResult> EstimarAlimentoAsync(
        ClaimsPrincipal principal, BancoDeDados db, IServicoIA ia, IConfiguration config, bool exigePremium,
        Func<Task<AlimentoEstimado>> estimar, CancellationToken ct)
    {
        var (autorizacao, negado) = await AutorizarAsync(principal, db, ia, config, exigePremium, ct);
        if (negado is not null) return negado;

        var (estimado, falhou) = await ChamarIAAsync(db, autorizacao!, estimar, Falha);
        if (falhou is not null) return falhou;

        var restantes = autorizacao!.Restantes;
        var proposta = new PropostaAlimentoDto(
            Limpo(estimado!.Nome, 80), Limpo(estimado!.Categoria, 40, "Outros"),
            Numero(estimado!.CarboPor100g, 100), Numero(estimado!.ProteinaPor100g, 100), Numero(estimado!.GorduraPor100g, 100),
            Numero(estimado!.PorcaoPadraoG, 2000) is > 0 and var porcao ? porcao : 100,
            Limpo(estimado!.PorcaoDescricao, 40, "1 porção"), OrigemAlimento.IA, null,
            string.IsNullOrWhiteSpace(estimado!.Observacao) ? null : Limpo(estimado!.Observacao, 300),
            estimado!.CaloriasPor100g is >= 0 and <= 1000 ? estimado!.CaloriasPor100g : null,
            estimado.FibraPor100g is >= 0 and <= 100 ? estimado.FibraPor100g : null);
        return Results.Ok(new AlimentoEstimadoDto(proposta, restantes));
    }

    private static string Limpo(string? texto, int max, string padrao = "")
    {
        var t = texto?.Trim() ?? "";
        return t.Length == 0 ? padrao : t[..Math.Min(max, t.Length)];
    }

    private static double Numero(double valor, double max) =>
        double.IsFinite(valor) ? Math.Clamp(Math.Round(valor, 1), 0, max) : 0;

    // Plano alimentar

    // o plano é um dado sensível: além do consentimento geral, pede confirmação a cada envio; o arquivo não é guardado
    private static async Task<IResult> LerPlanoAlimentar(
        LerPlanoAlimentarReq req, ClaimsPrincipal principal, BancoDeDados db, IServicoIA ia, IConfiguration config, CancellationToken ct)
    {
        if (!req.ConfirmaEnvio)
            return Erro.Invalido("Confirme que concorda com o envio deste documento à IA.", "sem_confirmacao_envio");

        if (req.PaginasBase64 is not { Count: >= 1 and <= 3 } paginas)
            return Erro.Invalido("Envie de uma a três páginas do plano.");
        var imagens = new List<byte[]>();
        var tamanho = 0;
        foreach (var pagina in paginas)
        {
            if (!TentarLerFoto(pagina, out var foto, out var erro)) return erro!;
            tamanho += foto.Length;
            if (tamanho > MaxBytesFoto) return Erro.Invalido("As imagens do plano devem somar até 4 MB.");
            imagens.Add(foto);
        }

        var (autorizacao, negado) = await AutorizarAsync(principal, db, ia, config, exigePremium: false, ct);
        if (negado is not null) return negado;

        var (lida, falhou) = await ChamarIAAsync(db, autorizacao!, () => ia.LerPlanoAlimentarAsync(imagens, ct),
            ex => Erro.Status(503, ex.Message + " Você pode preencher as metas manualmente.", "ia_indisponivel"));
        if (falhou is not null) return falhou;

        return Results.Ok(new PlanoAlimentarLidoRespostaDto(SaneadorPlanoAlimentar.Sanear(lida!), autorizacao!.Restantes));
    }
}

public record LerPlanoAlimentarReq(List<string>? PaginasBase64, bool ConfirmaEnvio);
