using System.Security.Claims;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Servicos;
using MongoDB.Driver;

namespace DoceControle.Api.Endpoints;

public static class EndpointsMetas
{
    public static void MapMetas(this RouteGroupBuilder api)
    {
        api.MapGet("/metas", ObterVigente);
        api.MapPut("/metas", Registrar);
    }

    private static async Task<IResult> ObterVigente(ClaimsPrincipal principal, ServicoDia dia, string? data)
    {
        var quando = Formatos.LerData(data, out var d) ? d : Formatos.Hoje();
        var vigente = await dia.VigenteAsync(principal.UsuarioId(), quando);
        return Results.Json(vigente?.ParaDto());
    }

    private static async Task<IResult> Registrar(PlanoAlimentarReq req, ClaimsPrincipal principal, BancoDeDados db)
    {
        if (req.PercentualTreino is < 0 or > 100 || (req.PercentualTreino is not null && req.MetaCaloriasDia is null))
            return Erro.Invalido("O ajuste requer uma meta de calorias e uma porcentagem de 0 a 100.");
        if (req.MetaCaloriasDia is null && req.LimiteCarboDia is null)
            return Erro.Invalido("Informe a meta de calorias ou o limite de carboidratos.");
        if (req.MetaCaloriasDia is not (null or >= 1 and <= 50000))
            return Erro.Invalido("Informe uma meta válida de calorias.");
        if (req.DivisaoPersonalizada && req.LimiteCarboDia is null)
            return Erro.Invalido("Informe o limite de carboidratos para personalizar a divisão.");
        if (req.LimiteCarboDia is not (null or >= 1 and <= 1000))
            return Erro.Invalido("O limite diário de carboidratos deve ficar entre 1 e 1000 g.");
        if (req.MetaProteinaDia is not (null or (>= 1 and <= 500)))
            return Erro.Invalido("A meta de proteínas deve ficar entre 1 e 500 g.");

        if (req.MetaGorduraDia is not (null or >= 1 and <= 500))
            return Erro.Invalido("O limite de gorduras deve ficar entre 1 e 500 g.");
        if (req.MetaFibraDia is not (null or >= 1 and <= 200))
            return Erro.Invalido("A meta de fibras deve ficar entre 1 e 200 g.");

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

        // A data inicial é independente da vigência para que editar uma refeição não reinicie o prazo.
        if (req.MetaPerda is { } perda)
        {
            if (perda.Inicio < new DateOnly(2000, 1, 1) || perda.Inicio > hoje || perda.Inicio.Year > 9997)
                return Erro.Invalido("Confira a data inicial da meta de peso.");
            if (perda.Quilos is < 0.1 or > 100 || !double.IsFinite(perda.Quilos) || Math.Round(perda.Quilos, 1) != perda.Quilos)
                return Erro.Invalido("Informe os quilos com até uma casa decimal.");
            var dias = (perda.Fim, perda.Semanas) switch
            {
                ({ } fim, null) => fim.DayNumber - perda.Inicio.DayNumber,
                (null, >= 1 and <= 104) => perda.Semanas.Value * 7,
                _ => 0,
            };
            if (dias is < 7 or > 728)
                return Erro.Invalido("Escolha uma data final entre 7 e 728 dias após o início.");
            if ((decimal)perda.Quilos * 7 > 0.9m * dias)
                return Erro.Invalido("O ritmo ultrapassa o limite do planejador. Reveja os quilos e o prazo.");
        }

        var plano = new PlanoAlimentar
        {
            UsuarioId = usuarioId,
            VigenteDesde = hoje,
            LimiteCarboDia = req.LimiteCarboDia ?? 0,
            MetaCaloriasDia = req.MetaCaloriasDia,
            PercentualTreino = req.PercentualTreino,
            MetaPerda = req.MetaPerda,
            MetaFibraDia = req.MetaFibraDia,
            MetaGorduraDia = req.MetaGorduraDia,
            MetaProteinaDia = req.MetaProteinaDia,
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

        // Duas alterações no mesmo dia: vale a última. O índice único impede dois planos no mesmo dia.
        plano.Id = await db.ProximoIdAsync(db.PlanosAlimentares);
        for (var tentativa = 0; ; tentativa++)
        {
            var anterior = await db.PlanosAlimentares.FindOneAndDeleteAsync(p => p.UsuarioId == usuarioId && p.VigenteDesde == hoje);
            try
            {
                await db.PlanosAlimentares.InsertOneAsync(plano);
                break;
            }
            catch (MongoWriteException ex) when (BancoDeDados.ChaveDuplicada(ex) && tentativa < 2)
            {
                // Outra aba gravou o mesmo dia entre a remoção e a inclusão: tenta de novo.
            }
            catch when (anterior is not null)
            {
                // Falha inesperada: devolve o plano anterior para não deixar o dia sem meta.
                await db.PlanosAlimentares.InsertOneAsync(anterior);
                throw;
            }
        }
        return Results.Ok(plano.ParaDto());
    }
}
