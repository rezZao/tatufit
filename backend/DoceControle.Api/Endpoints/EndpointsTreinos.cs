using System.Text.Json;
using System.Security.Claims;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Servicos;
using MongoDB.Driver;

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

        // A sessão só vira um registro no diário ao finalizar.
        var treino = id is null ? new Treino { UsuarioId = usuarioId }
            : await db.Treinos.Find(t => t.Id == id.Value && t.UsuarioId == usuarioId).FirstOrDefaultAsync();
        if (treino is null) return Results.NotFound();
        SessaoTreino? sessao = null;
        if (req.SessaoId is { } sessaoId)
        {
            if (id is not null || atividade != "Musculação") return Erro.Invalido("Sessão de musculação inválida.");
            sessao = await db.SessoesTreino.Find(s => s.UsuarioId == usuarioId && s.Id == sessaoId).FirstOrDefaultAsync();
            if (sessao is null || sessao.Versao != req.Versao) return EndpointsFichas.Conflito();
            var feitas = sessao.Series();
            if (feitas.Count == 0) return Erro.Invalido("Marque pelo menos uma série para concluir.");
            treino.ExecucaoJson = JsonSerializer.Serialize(new Execucao(sessao.Plano().Nome, feitas));
        }
        if (treino.ExecucaoJson is not null && atividade != "Musculação")
            return Erro.Invalido("A atividade de uma ficha é musculação.");
        treino.Atividade = atividade;
        treino.Intensidade = req.Intensidade;
        treino.DataHora = req.DataHora;
        treino.Minutos = req.Minutos;
        treino.PesoKg = req.PesoKg;
        treino.CaloriasAtivas = ativas;

        if (id is not null)
        {
            var gravado = await db.Treinos.ReplaceOneAsync(t => t.Id == id.Value && t.UsuarioId == usuarioId, treino);
            return gravado.MatchedCount == 0 ? Results.NotFound() : Results.Ok(treino.ParaDto());
        }

        if (sessao is not null)
        {
            // Encerra a sessão só se ninguém a alterou desde a leitura. Assim ela gera um único registro.
            var versao = sessao.Versao;
            var encerrada = await db.SessoesTreino.FindOneAndDeleteAsync(
                s => s.UsuarioId == usuarioId && s.Id == sessao.Id && s.Versao == versao);
            if (encerrada is null) return EndpointsFichas.Conflito();
        }
        treino.Id = await db.ProximoIdAsync(db.Treinos);
        try
        {
            await db.Treinos.InsertOneAsync(treino);
        }
        catch when (sessao is not null)
        {
            // Sem o registro, a sessão volta para ser retomada.
            await db.SessoesTreino.InsertOneAsync(sessao);
            throw;
        }
        return Results.Ok(treino.ParaDto());
    }

    private static async Task<IResult> Excluir(int id, ClaimsPrincipal usuario, BancoDeDados db)
    {
        var usuarioId = usuario.UsuarioId();
        var removidos = await db.Treinos.DeleteOneAsync(t => t.Id == id && t.UsuarioId == usuarioId);
        return removidos.DeletedCount == 0 ? Results.NotFound() : Results.NoContent();
    }
}
