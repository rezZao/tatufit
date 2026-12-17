using System.Security.Claims;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Servicos;
using Microsoft.EntityFrameworkCore;

namespace DoceControle.Api.Endpoints;

public static class EndpointsMetas
{
    public static void MapMetas(this RouteGroupBuilder api)
    {
        api.MapGet("/metas", ObterVigente);
        api.MapPut("/metas", Registrar);
        api.MapGet("/jejum", ObterJejum);
    }

    private static async Task<IResult> ObterVigente(ClaimsPrincipal principal, ServicoDia dia, string? data)
    {
        var quando = Formatos.LerData(data, out var d) ? d : Formatos.Hoje();
        var vigente = await dia.VigenteAsync(principal.UsuarioId(), quando);
        return Results.Json(vigente?.ParaDto());
    }

    private static async Task<IResult> Registrar(PlanoAlimentarReq req, ClaimsPrincipal principal, BancoDeDados db)
    {
        if (req.LimiteCarboDia is not (>= 1 and <= 1000))
            return Erro.Invalido("O limite diário de carboidratos deve ficar entre 1 e 1000 g.");
        if (req.MetaProteinaDia is not (null or (>= 1 and <= 500)))
            return Erro.Invalido("A meta de proteínas deve ficar entre 1 e 500 g.");
        if (req.JejumMaxMin is not (null or (>= 30 and <= 720)))
            return Erro.Invalido("O tempo máximo sem comer deve ficar entre 30 minutos e 12 horas.");

        var refeicoes = req.Refeicoes ?? [];
        if (refeicoes.Count is < 1 or > Regras.MaxRefeicoesPorDia)
            return Erro.Invalido($"Informe de 1 a {Regras.MaxRefeicoesPorDia} refeições.");

        var entradas = new List<(string Nome, TimeOnly Horario, double? LimiteCarbo)>();
        foreach (var r in refeicoes)
        {
            var nome = r.Nome?.Trim() ?? "";
            if (nome.Length is < 1 or > 40) return Erro.Invalido("Dê um nome a cada refeição (até 40 letras).");
            if (!Formatos.LerHora(r.Horario, out var horario))
                return Erro.Invalido($"Informe o horário de \"{nome}\".");
            if (entradas.Any(e => Conversoes.MesmoNome(e.Nome, nome)))
                return Erro.Invalido($"Há duas refeições chamadas \"{nome}\".");
            if (req.DivisaoPersonalizada && r.LimiteCarbo is not (>= 0 and <= 1000))
                return Erro.Invalido($"Informe os carboidratos de \"{nome}\".");
            entradas.Add((nome, horario, r.LimiteCarbo));
        }

        var usuarioId = principal.UsuarioId();
        var hoje = Formatos.LerData(req.Hoje, out var informado) ? informado : Formatos.Hoje();

        var plano = new PlanoAlimentar
        {
            UsuarioId = usuarioId,
            VigenteDesde = hoje,
            LimiteCarboDia = req.LimiteCarboDia,
            MetaProteinaDia = req.MetaProteinaDia,
            JejumMaxMin = req.JejumMaxMin,
            DivisaoPersonalizada = req.DivisaoPersonalizada,
            CriadaEm = DateTime.Now,
        };

        try
        {
            plano.GerarDieta(entradas.OrderBy(e => e.Horario).ToList());
        }
        catch (InvalidOperationException ex)
        {
            return Erro.Invalido(ex.Message, "divisao_acima_do_limite");
        }

        // Duas alterações no mesmo dia: vale a última.
        await using var transacao = await db.Database.BeginTransactionAsync();
        await db.PlanosAlimentares.Where(p => p.UsuarioId == usuarioId && p.VigenteDesde == hoje).ExecuteDeleteAsync();
        db.PlanosAlimentares.Add(plano);
        await db.SaveChangesAsync();
        await transacao.CommitAsync();
        return Results.Ok(plano.ParaDto());
    }

    private static async Task<IResult> ObterJejum(
        ClaimsPrincipal principal, BancoDeDados db, ServicoDia servico, string? agora)
    {
        var momento = DateTime.TryParse(agora, System.Globalization.CultureInfo.InvariantCulture,
            System.Globalization.DateTimeStyles.None, out var informado) ? informado : DateTime.Now;
        var dia = DateOnly.FromDateTime(momento);
        var usuarioId = principal.UsuarioId();

        var plano = await servico.VigenteAsync(usuarioId, dia);
        if (plano?.JejumMaxMin is not { } limite)
            return Results.Ok(new JejumDto(EstadoJejum.SemLimite, 0, null, 0, null));

        var inicio = dia.ToDateTime(TimeOnly.MinValue);
        var registros = await db.Refeicoes.AsNoTracking()
            .Where(r => r.UsuarioId == usuarioId && r.DataHora >= inicio && r.DataHora < inicio.AddDays(1) && r.DataHora <= momento)
            .Select(r => new { r.DataHora, r.Refeicao })
            .ToListAsync();

        var metas = plano.Metas.OrderBy(m => m.Horario).ToList();
        DateTime? ultima = registros.Count > 0 ? registros.Max(r => r.DataHora) : null;
        // Registrar a última refeição do plano encerra a contagem: o resto do dia é descanso, não jejum.
        var encerrado = metas.Count > 0 && registros.Any(r => Conversoes.MesmoNome(r.Refeicao, metas[^1].Nome));

        var avaliacao = Regras.AvaliarJejum(
            momento, limite, ultima, metas.Count > 0 ? metas[0].Horario : null, encerrado);
        return Results.Ok(new JejumDto(
            avaliacao.Estado, avaliacao.Minutos, limite, avaliacao.RestanteMin,
            avaliacao.Estado == EstadoJejum.Excedido ? Textos.JejumExcedido : null));
    }
}
