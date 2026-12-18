using System.Security.Claims;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Servicos;
using MongoDB.Driver;

namespace DoceControle.Api.Endpoints;

public static class EndpointsAlimentos
{
    private const int MaxAlimentosProprios = 300;

    public static void MapAlimentos(this RouteGroupBuilder api)
    {
        var g = api.MapGroup("/alimentos");
        g.MapGet("", Buscar);
        g.MapPost("", Criar);
        g.MapDelete("/{id:int}", Excluir);
        g.MapGet("/codigo/{codigo}", PorCodigo);
    }

    private static async Task<IResult> Buscar(ClaimsPrincipal principal, BancoDeDados db, string? busca, int? limite)
    {
        var usuarioId = principal.UsuarioId();
        var termos = Regras.Normalizar(busca ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var todos = await db.Alimentos
            .Find(a => a.UsuarioId == null || a.UsuarioId == usuarioId)
            .SortBy(a => a.Ordem).ThenBy(a => a.Id)
            .ToListAsync();

        var encontrados = todos
            .Where(a => termos.All(t => a.NomeBusca.Contains(t)))
            .OrderBy(a => termos.Length > 0 && a.NomeBusca.StartsWith(termos[0]) ? 0 : 1)
            .ThenBy(a => a.UsuarioId is null ? 1 : 0) // os criados pelo usuário aparecem primeiro
            .Take(Math.Clamp(limite ?? 20, 1, 400))
            .Select(a => a.ParaDto());
        return Results.Ok(encontrados);
    }

    private static async Task<IResult> Criar(NovoAlimentoReq req, ClaimsPrincipal principal, BancoDeDados db)
    {
        if (req.FibraPor100g is not (null or >= 0 and <= 100))
            return Erro.Invalido("Informe de 0 a 100 g de fibras por 100 g.");
        if (req.CaloriasPor100g is not (null or >= 0 and <= 1000))
            return Erro.Invalido("Confira as calorias por 100 g.");
        if (req.Origem == OrigemAlimento.Base) return Erro.Invalido("Origem inválida.");

        var codigo = string.IsNullOrWhiteSpace(req.CodigoBarras) ? null : req.CodigoBarras.Trim();
        if (Regras.ValidarAlimento(req.Nome, req.CarboPor100g, req.ProteinaPor100g, req.GorduraPor100g, req.PorcaoPadraoG, req.PorcaoDescricao, codigo)
            is { } mensagem)
            return Erro.Invalido(mensagem);
        if (codigo is not null) codigo = Regras.NormalizarCodigoDeBarras(codigo);

        var usuarioId = principal.UsuarioId();
        if (await db.Alimentos.CountDocumentsAsync(a => a.UsuarioId == usuarioId) >= MaxAlimentosProprios)
            return Erro.Invalido($"O limite é de {MaxAlimentosProprios} alimentos criados por você.");

        // Nomes iguais deixariam a busca e a IA ambíguas.
        var nome = req.Nome!.Trim();
        var nomeBusca = Regras.Normalizar(nome);
        if (await db.Alimentos.Find(a => a.NomeBusca == nomeBusca && (a.UsuarioId == null || a.UsuarioId == usuarioId)).AnyAsync())
            return Erro.Status(409, "Já existe um alimento com esse nome. Use outro nome ou escolha o que já existe.", "nome_em_uso");

        var alimento = new Alimento
        {
            UsuarioId = usuarioId,
            Origem = req.Origem,
            CodigoBarras = codigo,
            Nome = nome,
            NomeBusca = nomeBusca,
            Categoria = string.IsNullOrWhiteSpace(req.Categoria) ? "Meus alimentos" : req.Categoria.Trim(),
            CarboPor100g = Math.Round(req.CarboPor100g, 1),
            ProteinaPor100g = Math.Round(req.ProteinaPor100g, 1),
            CaloriasInformadas = req.CaloriasPor100g,
            FibraPor100g = req.FibraPor100g is { } fibra ? Math.Round(fibra, 1) : null,
            GorduraPor100g = Math.Round(req.GorduraPor100g, 1),
            PorcaoPadraoG = Math.Round(req.PorcaoPadraoG, 1),
            PorcaoDescricao = string.IsNullOrWhiteSpace(req.PorcaoDescricao) ? "1 porção" : req.PorcaoDescricao.Trim(),
            Tipos = "", // alimentos criados pelo usuário não entram nas porções de exemplo da dieta
            Ordem = 100000,
        };
        alimento.Id = await db.ProximoIdAsync(db.Alimentos);
        await db.Alimentos.InsertOneAsync(alimento);
        return Results.Ok(alimento.ParaDto());
    }

    private static async Task<IResult> Excluir(int id, ClaimsPrincipal principal, BancoDeDados db)
    {
        var usuarioId = principal.UsuarioId();
        if (!await db.Alimentos.Find(a => a.Id == id && a.UsuarioId == usuarioId).AnyAsync()) return Results.NotFound();
        // Excluir mudaria o histórico de quem já registrou refeições com o alimento.
        if (await db.Refeicoes.Find(r => r.Itens.Any(i => i.AlimentoId == id)).AnyAsync())
            return Erro.Status(409, "Este alimento já foi usado em refeições e não pode ser excluído.", "alimento_em_uso");

        await db.Alimentos.DeleteOneAsync(a => a.Id == id && a.UsuarioId == usuarioId);
        return Results.Ok();
    }

    private static async Task<IResult> PorCodigo(
        string codigo, ClaimsPrincipal principal, BancoDeDados db, IConsultaCodigoBarras consulta, CancellationToken ct)
    {
        codigo = codigo.Trim();
        if (!Regras.CodigoDeBarrasValido(codigo)) return Erro.Invalido("Código de barras inválido.", "codigo_invalido");
        codigo = Regras.NormalizarCodigoDeBarras(codigo);

        var usuarioId = principal.UsuarioId();
        // O alimento do próprio usuário tem prioridade sobre o da base.
        var existente = (await db.Alimentos
            .Find(a => a.CodigoBarras == codigo && (a.UsuarioId == null || a.UsuarioId == usuarioId))
            .ToListAsync(ct))
            .OrderBy(a => a.UsuarioId == null ? 1 : 0)
            .FirstOrDefault();
        if (existente is not null) return Results.Ok(new CodigoBarrasDto(existente.ParaDto(), null));

        ProdutoCodigo? produto;
        try
        {
            produto = await consulta.ConsultarAsync(codigo, ct);
        }
        catch (ConsultaCodigoIndisponivelException ex)
        {
            return Erro.Status(503, ex.Message + " Você pode cadastrar o alimento manualmente.", "consulta_indisponivel");
        }
        if (produto is null)
            return Erro.Status(404, "Esse produto não está na base de códigos de barras. Cadastre-o manualmente.", "produto_nao_encontrado");

        var incompleto = produto.CarboPor100g is null || produto.ProteinaPor100g is null || produto.GorduraPor100g is null;
        return Results.Ok(new CodigoBarrasDto(null, new PropostaAlimentoDto(
            produto.Nome.Length > 0 ? produto.Nome : $"Produto {codigo}",
            "Industrializados",
            produto.CarboPor100g, produto.ProteinaPor100g, produto.GorduraPor100g,
            produto.PorcaoG ?? 100, produto.PorcaoDescricao ?? (produto.PorcaoG is null ? "100 g" : "1 porção"),
            OrigemAlimento.CodigoBarras, codigo,
            incompleto
                ? "Produto encontrado, mas sem todos os valores nutricionais: complete pelo rótulo."
                : "Dados do Open Food Facts, uma base colaborativa. Confira com o rótulo antes de salvar.", produto.CaloriasPor100g, produto.FibraPor100g)));
    }
}
