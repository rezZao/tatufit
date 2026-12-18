using System.Globalization;
using System.Net.Mail;
using System.Security.Claims;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Servicos;
using DoceControle.Api.Servicos.IA;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using MongoDB.Driver;

namespace DoceControle.Api.Endpoints;

public static class Sessao
{
    // Versão da sessão gravada no cookie. Cookies anteriores a 18/12/2026 não têm a informação e valem como versão 0.
    public const string ClaimVersao = "versao_sessao";

    public static int UsuarioId(this ClaimsPrincipal principal) =>
        int.Parse(principal.FindFirstValue(ClaimTypes.NameIdentifier)!);

    public static int VersaoDoCookie(ClaimsPrincipal principal) =>
        int.TryParse(principal.FindFirstValue(ClaimVersao), NumberStyles.None, CultureInfo.InvariantCulture, out var versao) ? versao : 0;

    public static Task EntrarAsync(HttpContext http, Usuario usuario)
    {
        var identidade = new ClaimsIdentity(
            [
                new Claim(ClaimTypes.NameIdentifier, usuario.Id.ToString(CultureInfo.InvariantCulture)),
                new Claim(ClaimVersao, usuario.VersaoSessao.ToString(CultureInfo.InvariantCulture)),
            ],
            CookieAuthenticationDefaults.AuthenticationScheme);
        return http.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identidade));
    }

    // premium sem limite, a menos que IA:LimiteDiarioPremium defina um teto
    public static int? LimiteDiarioIA(IConfiguration config, Plano plano)
    {
        if (plano != Plano.Premium) return config.GetValue("IA:LimiteDiarioGratuito", 5);
        var teto = config.GetValue<int?>("IA:LimiteDiarioPremium");
        return teto is > 0 ? teto : null;
    }
}

// Versão da política de privacidade e do consentimento do cadastro. O site envia a mesma em frontend/src/api.ts (versaoTermos).
// Ao mudar o texto de finalidades, serviços, transferência ou direitos, suba a versão: as contas aceitam de novo (LGPD, art. 8º, § 6º).
public static class Termos
{
    public const int Versao = 1;

    public static bool Pendentes(Usuario usuario) => usuario.VersaoTermos < Versao || usuario.MaioridadeDeclaradaEm is null;
}

public static class EndpointsConta
{
    public const int SenhaMinima = 12;

    public static void MapConta(this RouteGroupBuilder api)
    {
        var g = api.MapGroup("/conta");
        g.MapPost("/cadastro", Cadastrar).AllowAnonymous().RequireRateLimiting("entrada");
        g.MapPost("/entrar", Entrar).AllowAnonymous().RequireRateLimiting("entrada");
        g.MapPost("/sair", Sair).AllowAnonymous();
        g.MapGet("", Obter);
        g.MapPut("/consentimento-ia", MudarConsentimentoIA);
        g.MapPost("/termos", AceitarTermos);
        g.MapPut("/nome", MudarNome);
        g.MapPut("/email", MudarEmail);
        g.MapPut("/senha", MudarSenha);
        g.MapGet("/exportar", Exportar);
        g.MapPost("/excluir", Excluir);

        var assinatura = api.MapGroup("/assinatura");
        assinatura.MapPost("/assinar", Assinar);
        assinatura.MapPost("/cancelar", Cancelar);
    }

    private static string? ErroNome(string nome) => nome.Length is < 2 or > 80 ? "Informe o seu nome." : null;

    private static bool EmailValido(string email) =>
        email.Length <= 160 && MailAddress.TryCreate(email, out _) && email.Contains('.');

    // Vale para senhas novas. Contas criadas com 8 caracteres continuam entrando até trocar a senha.
    private static string? ErroSenha(string senha) =>
        senha.Length < SenhaMinima ? $"A senha precisa ter pelo menos {SenhaMinima} caracteres."
        : senha.Length > 128 ? "A senha pode ter no máximo 128 caracteres."
        : null;

    private static IResult TermosDesatualizados() =>
        Erro.Invalido("Atualize a página e confira os termos de privacidade.", "termos_desatualizados");

    private static IResult SemMaioridade() =>
        Erro.Invalido("O TatuFit é só para maiores de 18 anos.", "sem_maioridade");

    // A confirmação por senha conta como tentativa de acesso: uma sessão roubada não serve para descobrir a senha.
    private static IResult? RecusarSenha(Usuario usuario, string? senha, IPasswordHasher<Usuario> hasher, ProtecaoLogin protecao)
    {
        if (protecao.Bloqueado(usuario.Email)) return protecao.Recusa();
        if (hasher.VerifyHashedPassword(usuario, usuario.SenhaHash, senha ?? "") != PasswordVerificationResult.Failed) return null;
        protecao.RegistrarFalha(usuario.Email);
        return Erro.Status(403, "Senha incorreta.", "credenciais");
    }

    private static async Task<IResult> Cadastrar(
        CadastroReq req, BancoDeDados db, IPasswordHasher<Usuario> hasher, HttpContext http)
    {
        var nome = req.Nome?.Trim() ?? "";
        var email = req.Email?.Trim().ToLowerInvariant() ?? "";
        var senha = req.Senha ?? "";

        if (!req.ConsentimentoDadosSaude)
            return Erro.Invalido(
                "Para criar a conta é preciso consentir com o tratamento dos seus dados de saúde.", "sem_consentimento");
        if (!req.MaiorDeIdade) return SemMaioridade();
        if (req.VersaoTermos != Termos.Versao) return TermosDesatualizados();
        if (ErroNome(nome) is { } erroNome) return Erro.Invalido(erroNome);
        if (!EmailValido(email)) return Erro.Invalido("Informe um e-mail válido.");
        if (ErroSenha(senha) is { } erroSenha) return Erro.Invalido(erroSenha);
        if (await db.Usuarios.Find(u => u.Email == email).AnyAsync())
            return Erro.Status(409, "Já existe uma conta com este e-mail.", "email_em_uso");

        if (req.ConsentimentoIA && req.ProvedorIA != "Groq")
            return Erro.Invalido("Atualize a página e confira o consentimento da GroqCloud.");
        var agora = DateTime.Now;
        var usuario = new Usuario
        {
            Nome = nome,
            Email = email,
            ConsentimentoEm = agora,
            ConsentimentoGroqEm = req.ConsentimentoIA ? agora : null,
            CriadoEm = agora,
            VersaoTermos = Termos.Versao,
            TermosAceitosEm = agora,
            MaioridadeDeclaradaEm = agora,
        };
        usuario.SenhaHash = hasher.HashPassword(usuario, senha);
        usuario.Id = await db.ProximoIdAsync(db.Usuarios);
        try
        {
            await db.Usuarios.InsertOneAsync(usuario);
        }
        catch (MongoWriteException ex) when (BancoDeDados.ChaveDuplicada(ex))
        {
            // Dois cadastros simultâneos com o mesmo e-mail: o índice único decide.
            return Erro.Status(409, "Já existe uma conta com este e-mail.", "email_em_uso");
        }

        await Sessao.EntrarAsync(http, usuario);
        return Results.Ok();
    }

    // Hash de uma senha aleatória: um e-mail sem conta leva o mesmo tempo de conferência que um com conta.
    private static string? hashFicticio;

    private static async Task<IResult> Entrar(
        EntrarReq req, BancoDeDados db, IPasswordHasher<Usuario> hasher, ProtecaoLogin protecao, HttpContext http)
    {
        var email = req.Email?.Trim().ToLowerInvariant() ?? "";
        if (protecao.Bloqueado(email)) return protecao.Recusa();
        var usuario = await db.Usuarios.Find(u => u.Email == email).FirstOrDefaultAsync();

        hashFicticio ??= hasher.HashPassword(new Usuario(), Guid.NewGuid().ToString("N"));
        var confere = hasher.VerifyHashedPassword(
            usuario ?? new Usuario(), usuario?.SenhaHash ?? hashFicticio, req.Senha ?? "") != PasswordVerificationResult.Failed;
        if (usuario is null || !confere)
        {
            protecao.RegistrarFalha(email);
            return Erro.Status(401, "E-mail ou senha incorretos.", "credenciais");
        }

        protecao.Limpar(email);
        await Sessao.EntrarAsync(http, usuario);
        return Results.Ok();
    }

    // Sair encerra o login em todos os aparelhos: a versão da sessão sobe e os cookies emitidos antes deixam de valer.
    private static async Task Sair(HttpContext http, BancoDeDados db, ContasAtivas contas)
    {
        if (http.User.Identity?.IsAuthenticated == true
            && int.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), NumberStyles.None, CultureInfo.InvariantCulture, out var id))
        {
            await db.Usuarios.UpdateOneAsync(u => u.Id == id, Builders<Usuario>.Update.Inc(u => u.VersaoSessao, 1));
            contas.Esquecer(id);
        }
        await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    }

    private static async Task<IResult> Obter(
        ClaimsPrincipal principal, BancoDeDados db, IServicoIA ia, IProvedorPagamento pagamento,
        IConfiguration config, HttpContext http)
    {
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstOrDefaultAsync();
        if (usuario is null)
        {
            await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.Unauthorized();
        }

        var hoje = Formatos.Hoje();
        var usos = await db.UsosIA.Find(x => x.UsuarioId == id && x.Data == hoje)
            .Project(x => x.Quantidade).FirstOrDefaultAsync();

        return Results.Ok(new ContaDto(
            usuario.Nome, usuario.Email, usuario.Plano, usuario.ConsentimentoEm,
            await db.PlanosAlimentares.Find(p => p.UsuarioId == id).AnyAsync(),
            new IaEstadoDto(
                ia.Configurada, usuario.ConsentimentoGroqEm is not null,
                Sessao.LimiteDiarioIA(config, usuario.Plano), usos,
                usuario.Plano == Plano.Premium),
            pagamento.Simulado,
            config.GetValue("Sessao:MinutosInatividade", 60),
            Termos.Pendentes(usuario)));
    }

    private static async Task<IResult> MudarConsentimentoIA(
        ConsentimentoIAReq req, ClaimsPrincipal principal, BancoDeDados db)
    {
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstAsync();
        if (req.Consentir && req.ProvedorIA != "Groq")
            return Erro.Invalido("Atualize a página e confira o consentimento da GroqCloud.");
        var consentimento = req.Consentir ? usuario.ConsentimentoGroqEm ?? DateTime.Now : (DateTime?)null;
        await db.Usuarios.UpdateOneAsync(u => u.Id == id,
            Builders<Usuario>.Update.Set(u => u.ConsentimentoGroqEm, consentimento));

        if (!req.Consentir)
        {
            // Sem consentimento, sugestões ainda não confirmadas deixam de ser guardadas.
            await db.SugestoesIA.DeleteManyAsync(s => s.UsuarioId == id && !s.Confirmada);
        }
        return Results.Ok();
    }

    // Contas anteriores à política de 18/12/2026 declaram a maioridade e aceitam o texto novo antes de continuar.
    private static async Task<IResult> AceitarTermos(
        TermosReq req, ClaimsPrincipal principal, BancoDeDados db, CancellationToken ct)
    {
        if (req.VersaoTermos != Termos.Versao) return TermosDesatualizados();
        if (!req.MaiorDeIdade) return SemMaioridade();
        if (!req.ConsentimentoDadosSaude)
            return Erro.Invalido(
                "Para continuar é preciso consentir com o tratamento dos seus dados de saúde.", "sem_consentimento");

        var id = principal.UsuarioId();
        var agora = DateTime.Now;
        await db.Usuarios.UpdateOneAsync(u => u.Id == id, Builders<Usuario>.Update
            .Set(u => u.VersaoTermos, Termos.Versao)
            .Set(u => u.TermosAceitosEm, agora)
            .Set(u => u.MaioridadeDeclaradaEm, agora), cancellationToken: ct);
        return Results.Ok();
    }

    private static async Task<IResult> MudarNome(NomeReq req, ClaimsPrincipal principal, BancoDeDados db, CancellationToken ct)
    {
        var nome = req.Nome?.Trim() ?? "";
        if (ErroNome(nome) is { } erro) return Erro.Invalido(erro);
        var id = principal.UsuarioId();
        await db.Usuarios.UpdateOneAsync(u => u.Id == id, Builders<Usuario>.Update.Set(u => u.Nome, nome), cancellationToken: ct);
        return Results.Ok();
    }

    // Trocar o e-mail exige a senha: com uma sessão esquecida aberta, ninguém toma a conta.
    private static async Task<IResult> MudarEmail(
        EmailReq req, ClaimsPrincipal principal, BancoDeDados db, IPasswordHasher<Usuario> hasher, ProtecaoLogin protecao,
        CancellationToken ct)
    {
        var email = req.Email?.Trim().ToLowerInvariant() ?? "";
        if (!EmailValido(email)) return Erro.Invalido("Informe um e-mail válido.");
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstAsync(ct);
        if (RecusarSenha(usuario, req.Senha, hasher, protecao) is { } recusa) return recusa;
        if (email == usuario.Email) return Results.Ok();

        if (await db.Usuarios.Find(u => u.Email == email).AnyAsync(ct))
            return Erro.Status(409, "Já existe uma conta com este e-mail.", "email_em_uso");
        try
        {
            await db.Usuarios.UpdateOneAsync(u => u.Id == id, Builders<Usuario>.Update.Set(u => u.Email, email), cancellationToken: ct);
        }
        catch (MongoWriteException ex) when (BancoDeDados.ChaveDuplicada(ex))
        {
            return Erro.Status(409, "Já existe uma conta com este e-mail.", "email_em_uso");
        }
        return Results.Ok();
    }

    // A senha nova encerra o login dos outros aparelhos. Este continua conectado.
    private static async Task<IResult> MudarSenha(
        SenhaReq req, ClaimsPrincipal principal, BancoDeDados db, IPasswordHasher<Usuario> hasher, ProtecaoLogin protecao,
        ContasAtivas contas, HttpContext http, CancellationToken ct)
    {
        var nova = req.NovaSenha ?? "";
        if (ErroSenha(nova) is { } erro) return Erro.Invalido(erro);
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstAsync(ct);
        if (RecusarSenha(usuario, req.SenhaAtual, hasher, protecao) is { } recusa) return recusa;

        var atualizado = await db.Usuarios.FindOneAndUpdateAsync(u => u.Id == id,
            Builders<Usuario>.Update.Set(u => u.SenhaHash, hasher.HashPassword(usuario, nova)).Inc(u => u.VersaoSessao, 1),
            new FindOneAndUpdateOptions<Usuario> { ReturnDocument = ReturnDocument.After }, ct);
        contas.Esquecer(id);
        await Sessao.EntrarAsync(http, atualizado);
        return Results.Ok();
    }

    private static readonly JsonSerializerOptions OpcoesExportacao = new(JsonSerializerDefaults.Web)
    {
        WriteIndented = true,
        // Acentos legíveis no arquivo baixado. Ele vai como anexo e não é interpretado pelo navegador.
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        Converters = { new JsonStringEnumConverter() },
    };

    // Cópia dos dados da conta em JSON (LGPD, art. 18, II e V, e art. 19). Sem a senha e sem dados internos da sessão.
    private static async Task<IResult> Exportar(ClaimsPrincipal principal, BancoDeDados db, CancellationToken ct)
    {
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstAsync(ct);
        var refeicoes = await db.Refeicoes.Find(r => r.UsuarioId == id).SortBy(r => r.DataHora).ThenBy(r => r.Id).ToListAsync(ct);
        await db.CompletarItensAsync(refeicoes, ct);

        var dados = new
        {
            Sobre = new
            {
                GeradoEm = DateTime.Now,
                Conteudo = "Cópia dos dados pessoais que o TatuFit guarda nesta conta (LGPD, art. 18, II e V, e art. 19).",
                Origem = "Os dados foram informados por você no TatuFit. Os valores nutricionais do catálogo vêm da base do " +
                    "TatuFit, e os itens marcados como da IA vieram de sugestões que você conferiu e confirmou.",
                Finalidade = "Montar a dieta, o painel, o histórico e o relatório e ajustar a meta do dia pelos treinos.",
                NaoIncluido = "A senha, guardada só como resumo irreversível; as fotos e os textos enviados à IA, que não são " +
                    "guardados; e as respostas do quiz, que ficam só no navegador.",
                Politica = "Política de privacidade: página /privacidade do TatuFit.",
            },
            Conta = new
            {
                usuario.Nome,
                usuario.Email,
                usuario.Plano,
                usuario.CriadoEm,
                ConsentimentoDadosSaudeEm = usuario.ConsentimentoEm,
                usuario.ConsentimentoGroqEm,
                usuario.VersaoTermos,
                usuario.TermosAceitosEm,
                usuario.MaioridadeDeclaradaEm,
            },
            PlanosAlimentares = (await db.PlanosAlimentares.Find(p => p.UsuarioId == id).SortBy(p => p.VigenteDesde).ToListAsync(ct))
                .Select(p => p.ParaDto()),
            Refeicoes = refeicoes.Select(r => r.ParaDto()),
            Treinos = (await db.Treinos.Find(t => t.UsuarioId == id).SortBy(t => t.DataHora).ThenBy(t => t.Id).ToListAsync(ct))
                .Select(t => t.ParaDto()),
            Fichas = (await db.Fichas.Find(f => f.UsuarioId == id).SortBy(f => f.Id).ToListAsync(ct))
                .Select(f => new { f.Id, Plano = f.Ler() }),
            TreinoEmAndamento = (await db.SessoesTreino.Find(s => s.UsuarioId == id).ToListAsync(ct))
                .Select(s => new { InicioUtc = DateTime.SpecifyKind(s.InicioUtc, DateTimeKind.Utc), Plano = s.Plano(), Series = s.Series() }),
            AlimentosProprios = (await db.Alimentos.Find(a => a.UsuarioId == id).SortBy(a => a.Id).ToListAsync(ct))
                .Select(a => a.ParaDto()),
            SugestoesIA = (await db.SugestoesIA.Find(s => s.UsuarioId == id).SortBy(s => s.CriadaEm).ToListAsync(ct))
                .Select(s => new { s.Id, s.Entrada, s.Confirmada, s.CriadaEm, Itens = JsonNode.Parse(s.ItensJson) }),
            UsosIA = (await db.UsosIA.Find(x => x.UsuarioId == id).SortBy(x => x.Data).ToListAsync(ct))
                .Select(x => new { Data = Formatos.Data(x.Data), x.Quantidade }),
        };

        var arquivo = JsonSerializer.SerializeToUtf8Bytes(dados, OpcoesExportacao);
        return Results.File(arquivo, "application/json; charset=utf-8", $"tatufit-meus-dados-{Formatos.Data(Formatos.Hoje())}.json");
    }

    private static async Task<IResult> Excluir(
        ExcluirContaReq req, ClaimsPrincipal principal, BancoDeDados db, IPasswordHasher<Usuario> hasher,
        IProvedorPagamento pagamento, ProtecaoLogin protecao, ContasAtivas contas, HttpContext http, CancellationToken ct)
    {
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstAsync(ct);
        if (RecusarSenha(usuario, req.Senha, hasher, protecao) is { } recusa) return recusa;

        if (usuario.Plano == Plano.Premium) await pagamento.CancelarAsync(usuario, ct);
        // Sem exclusão em cascata no MongoDB: remove cada coleção da conta e, por último, o usuário.
        await db.Refeicoes.DeleteManyAsync(r => r.UsuarioId == id, ct);
        await db.Treinos.DeleteManyAsync(t => t.UsuarioId == id, ct);
        await db.SessoesTreino.DeleteManyAsync(s => s.UsuarioId == id, ct);
        await db.Fichas.DeleteManyAsync(f => f.UsuarioId == id, ct);
        await db.PlanosAlimentares.DeleteManyAsync(p => p.UsuarioId == id, ct);
        await db.SugestoesIA.DeleteManyAsync(s => s.UsuarioId == id, ct);
        await db.UsosIA.DeleteManyAsync(x => x.UsuarioId == id, ct);
        await db.Alimentos.DeleteManyAsync(a => a.UsuarioId == id, ct);
        await db.Usuarios.DeleteOneAsync(u => u.Id == id, ct);
        contas.Esquecer(id);
        await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return Results.Ok();
    }

    private static async Task<IResult> Assinar(
        ClaimsPrincipal principal, BancoDeDados db, IProvedorPagamento pagamento, CancellationToken ct)
    {
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstAsync(ct);
        if (usuario.Plano == Plano.Premium) return Results.Ok();

        if (!await pagamento.AssinarAsync(usuario, ct))
            return Erro.Status(402, "O provedor de pagamento não confirmou a assinatura.", "pagamento");

        await db.Usuarios.UpdateOneAsync(u => u.Id == id, Builders<Usuario>.Update.Set(u => u.Plano, Plano.Premium), cancellationToken: ct);
        return Results.Ok();
    }

    private static async Task<IResult> Cancelar(
        ClaimsPrincipal principal, BancoDeDados db, IProvedorPagamento pagamento, CancellationToken ct)
    {
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstAsync(ct);
        if (usuario.Plano == Plano.Premium) await pagamento.CancelarAsync(usuario, ct);
        await db.Usuarios.UpdateOneAsync(u => u.Id == id, Builders<Usuario>.Update.Set(u => u.Plano, Plano.Gratuito), cancellationToken: ct);
        return Results.Ok();
    }
}
