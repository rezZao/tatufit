using System.Security.Claims;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Servicos;
using MongoDB.Driver;

namespace DoceControle.Api.Endpoints;

public static class EndpointsRegistros
{
    public static void MapRegistros(this RouteGroupBuilder api)
    {
        api.MapGet("/dia", ObterDia);
        api.MapGet("/historico", ObterHistorico);
        api.MapGet("/relatorio", ObterRelatorio);

        var refeicoes = api.MapGroup("/refeicoes");
        refeicoes.MapGet("/{id:int}", ObterRefeicao);
        refeicoes.MapPost("", CriarRefeicao);
        refeicoes.MapPut("/{id:int}", AtualizarRefeicao);
        refeicoes.MapDelete("/{id:int}", ExcluirRefeicao);
    }

    private static async Task<IResult> ObterDia(ClaimsPrincipal principal, ServicoDia servico, string? data)
    {
        var dia = Formatos.LerData(data, out var d) ? d : Formatos.Hoje();
        return Results.Ok(await servico.MontarDiaAsync(principal.UsuarioId(), dia));
    }

    private static (DateOnly De, DateOnly Ate) Periodo(string? ate, int? dias)
    {
        var fim = Formatos.LerData(ate, out var d) ? d : Formatos.Hoje();
        return (fim.AddDays(-(Math.Clamp(dias ?? 7, 1, 90) - 1)), fim);
    }

    private static async Task<IResult> ObterHistorico(
        ClaimsPrincipal principal, ServicoDia servico, string? ate, int? dias)
    {
        var (de, fim) = Periodo(ate, dias);
        return Results.Ok(await servico.HistoricoAsync(principal.UsuarioId(), de, fim));
    }

    private static async Task<IResult> ObterRelatorio(
        ClaimsPrincipal principal, ServicoDia servico, BancoDeDados db, string? ate, int? dias)
    {
        var (de, fim) = Periodo(ate, dias);
        var usuarioId = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == usuarioId).FirstAsync();
        return Results.Ok(await servico.RelatorioAsync(usuario, de, fim));
    }

    private static async Task<IResult> ObterRefeicao(int id, ClaimsPrincipal principal, BancoDeDados db)
    {
        var usuarioId = principal.UsuarioId();
        var registro = await db.Refeicoes.Find(r => r.Id == id && r.UsuarioId == usuarioId).FirstOrDefaultAsync();
        if (registro is null) return Results.NotFound();
        await db.CompletarItensAsync([registro]);
        return Results.Ok(registro.ParaDto());
    }

    private static bool DataHoraValida(DateTime dataHora) =>
        dataHora.Year >= 2000 && dataHora <= DateTime.Now.AddDays(2);

    private static async Task<(IResult? Erro, List<ItemRefeicao> Itens)> MontarItensAsync(
        RefeicaoReq req, BancoDeDados db, int usuarioId, int? sugestaoId)
    {
        if (string.IsNullOrWhiteSpace(req.Refeicao) || req.Refeicao.Trim().Length > 40)
            return (Erro.Invalido("Escolha a refeição."), []);
        if (!DataHoraValida(req.DataHora)) return (Erro.Invalido("Informe a data e a hora da refeição."), []);

        var itens = req.Itens ?? [];
        if (itens.Count is < 1 or > 40) return (Erro.Invalido("Inclua pelo menos um alimento."), []);
        if (itens.Any(i => i.QuantidadeG is not (> 0 and <= 5000)))
            return (Erro.Invalido("Informe a quantidade de cada alimento, em gramas."), []);

        var ids = itens.Select(i => i.AlimentoId).Distinct().ToList();
        // Só alimentos da base ou do próprio usuário.
        var alimentos = (await db.Alimentos
            .Find(a => ids.Contains(a.Id) && (a.UsuarioId == null || a.UsuarioId == usuarioId))
            .ToListAsync()).ToDictionary(a => a.Id);
        if (alimentos.Count != ids.Count) return (Erro.Invalido("Algum alimento não existe na base."), []);

        return (null, itens.Select(i => new ItemRefeicao
        {
            AlimentoId = i.AlimentoId,
            Alimento = alimentos[i.AlimentoId],
            QuantidadeG = i.QuantidadeG,
            SugestaoIAId = i.DaSugestao ? sugestaoId : null,
        }).ToList());
    }

    private static async Task<IResult> CriarRefeicao(
        RefeicaoReq req, ClaimsPrincipal principal, BancoDeDados db, ServicoDia servico)
    {
        var usuarioId = principal.UsuarioId();

        SugestaoIA? sugestao = null;
        if (req.SugestaoId is { } sugestaoId)
        {
            sugestao = await db.SugestoesIA.Find(
                s => s.Id == sugestaoId && s.UsuarioId == usuarioId && !s.Confirmada).FirstOrDefaultAsync();
            if (sugestao is null) return Erro.Invalido("Esta sugestão não está mais disponível.", "sugestao_invalida");
        }

        var (erro, itens) = await MontarItensAsync(req, db, usuarioId, sugestao?.Id);
        if (erro is not null) return erro;

        if (sugestao is not null)
        {
            // Confirmação atômica: a mesma sugestão não gera duas refeições.
            // A sugestão confirmada continua no banco (decisão de Lucas de 18/12/2026: registros de IA não são apagados).
            var confirmada = await db.SugestoesIA.UpdateOneAsync(
                s => s.Id == sugestao.Id && s.UsuarioId == usuarioId && !s.Confirmada && s.ItensJson == sugestao.ItensJson,
                Builders<SugestaoIA>.Update.Set(s => s.Confirmada, true));
            if (confirmada.ModifiedCount == 0)
                return Erro.Invalido("Esta sugestão não está mais disponível.", "sugestao_invalida");
        }
        var registro = new RegistroRefeicao
        {
            Id = await db.ProximoIdAsync(db.Refeicoes),
            UsuarioId = usuarioId, DataHora = req.DataHora, Refeicao = req.Refeicao!.Trim(), Itens = itens,
        };
        await db.Refeicoes.InsertOneAsync(registro);

        return Results.Ok(new RefeicaoGravadaDto(registro.ParaDto(), await servico.AvisosDeLimiteAsync(usuarioId, registro)));
    }

    private static async Task<IResult> AtualizarRefeicao(
        int id, RefeicaoReq req, ClaimsPrincipal principal, BancoDeDados db, ServicoDia servico)
    {
        var usuarioId = principal.UsuarioId();
        var registro = await db.Refeicoes.Find(r => r.Id == id && r.UsuarioId == usuarioId).FirstOrDefaultAsync();
        if (registro is null) return Results.NotFound();

        var sugestaoOriginal = registro.Itens.Select(i => i.SugestaoIAId).FirstOrDefault(s => s is not null);
        var (erro, itens) = await MontarItensAsync(req, db, usuarioId, sugestaoOriginal);
        if (erro is not null) return erro;

        registro.Itens = itens;
        registro.DataHora = req.DataHora;
        registro.Refeicao = req.Refeicao!.Trim();
        var gravado = await db.Refeicoes.ReplaceOneAsync(r => r.Id == id && r.UsuarioId == usuarioId, registro);
        if (gravado.MatchedCount == 0) return Results.NotFound();

        return Results.Ok(new RefeicaoGravadaDto(registro.ParaDto(), await servico.AvisosDeLimiteAsync(usuarioId, registro)));
    }

    private static async Task<IResult> ExcluirRefeicao(int id, ClaimsPrincipal principal, BancoDeDados db)
    {
        var usuarioId = principal.UsuarioId();
        var apagados = await db.Refeicoes.DeleteOneAsync(r => r.Id == id && r.UsuarioId == usuarioId);
        return apagados.DeletedCount == 0 ? Results.NotFound() : Results.Ok();
    }
}
