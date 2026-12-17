using System.Text.Json;
using System.Security.Claims;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Servicos;
using Microsoft.EntityFrameworkCore;

namespace DoceControle.Api.Endpoints;

public static class EndpointsTreinos
{
    public static void MapTreinos(this RouteGroupBuilder api)
    {
        // A consulta de treinos do usuário faz parte de GET /dia.
        var grupo = api.MapGroup("/treinos");
        grupo.MapGet("/atividades", () => Results.Ok(Regras.Atividades));
        grupo.MapPost("", (TreinoReq req, ClaimsPrincipal usuario, BancoDeDados db) =>
            Gravar(null, req, usuario.UsuarioId(), db));
        grupo.MapPut("/{id:int}", (int id, TreinoReq req, ClaimsPrincipal usuario, BancoDeDados db) =>
            Gravar(id, req, usuario.UsuarioId(), db));
        grupo.MapDelete("/{id:int}", Excluir);
    }

    private static async Task<IResult> Gravar(int? id, TreinoReq req, int usuarioId, BancoDeDados db)
    {
        if (req.DataHora.Kind != DateTimeKind.Unspecified || req.DataHora.Year < 2000 || req.DataHora > DateTime.Now.AddHours(14))
            return Erro.Invalido("Confira a data e a hora local do treino.");
        if (req.Minutos is < 1 or > 1440)
            return Erro.Invalido("Informe a duração em minutos, de 1 a 1440.");
        var atividade = req.Atividade?.Trim();
        if (atividade is not { Length: >= 1 and <= 60 } || req.Intensidade is not ("Leve" or "Moderada" or "Intensa"))
            return Erro.Invalido("Confira a atividade e a intensidade.");

        double ativas;
        if (req.CaloriasInformadas is { } informadas)
        {
            if (informadas is < 0 or > 50000 || req.PesoKg is not null)
                return Erro.Invalido("Informe apenas as calorias ativas, sem o peso.");
            ativas = Regras.Arredondar(informadas);
        }
        else
        {
            if (req.PesoKg is not (> 0 and <= 1000) || !Regras.Atividades.TryGetValue(atividade, out var opcoes))
                return Erro.Invalido("Para estimar, escolha uma atividade da lista e informe o peso em kg.");
            ativas = Regras.CaloriasAtivas(opcoes[req.Intensidade], req.PesoKg.Value, req.Minutos);
        }

        // A sessão só vira um registro no diário ao finalizar. O DELETE e o INSERT são atômicos.
        await using var transacao = await db.Database.BeginTransactionAsync();
        var treino = id is null ? new Treino { UsuarioId = usuarioId }
            : await db.Treinos.SingleOrDefaultAsync(t => t.Id == id && t.UsuarioId == usuarioId);
        if (treino is null) return Results.NotFound();
        if (req.SessaoId is { } sessaoId)
        {
            if (id is not null || atividade != "Musculação") return Erro.Invalido("Sessão de musculação inválida.");
            var sessao = await db.SessoesTreino.SingleOrDefaultAsync(s => s.UsuarioId == usuarioId && s.Id == sessaoId);
            if (sessao is null || sessao.Versao != req.Versao) return EndpointsFichas.Conflito();
            var feitas = sessao.Series();
            if (feitas.Count == 0) return Erro.Invalido("Marque pelo menos uma série para concluir.");
            treino.ExecucaoJson = JsonSerializer.Serialize(new Execucao(sessao.Plano().Nome, feitas));
            db.SessoesTreino.Remove(sessao);
        }
        if (treino.ExecucaoJson is not null && atividade != "Musculação")
            return Erro.Invalido("A atividade de uma ficha é musculação.");
        treino.Atividade = atividade;
        treino.Intensidade = req.Intensidade;
        treino.DataHora = req.DataHora;
        treino.Minutos = req.Minutos;
        treino.PesoKg = req.PesoKg;
        treino.CaloriasAtivas = ativas;
        if (id is null) db.Treinos.Add(treino);
        await db.SaveChangesAsync();
        await transacao.CommitAsync();
        return Results.Ok(treino.ParaDto());
    }

    private static async Task<IResult> Excluir(int id, ClaimsPrincipal usuario, BancoDeDados db)
    {
        var usuarioId = usuario.UsuarioId();
        var removidos = await db.Treinos.Where(t => t.Id == id && t.UsuarioId == usuarioId).ExecuteDeleteAsync();
        return removidos == 0 ? Results.NotFound() : Results.NoContent();
    }
}
