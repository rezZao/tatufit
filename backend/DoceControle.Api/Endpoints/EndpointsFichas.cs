using System.Security.Claims;
using System.Text.Json;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Servicos;
using Microsoft.EntityFrameworkCore;

namespace DoceControle.Api.Endpoints;

public static class EndpointsFichas
{
    public static void MapFichas(this RouteGroupBuilder api)
    {
        var grupo = api.MapGroup("/fichas");
        grupo.MapGet("", Listar);
        grupo.MapPost("", (PlanoTreino plano, ClaimsPrincipal usuario, BancoDeDados db) =>
            Salvar(null, plano, usuario.UsuarioId(), db));
        grupo.MapPut("/{id:int}", (int id, PlanoTreino plano, ClaimsPrincipal usuario, BancoDeDados db) =>
            Salvar(id, plano, usuario.UsuarioId(), db));
        grupo.MapDelete("/{id:int}", Excluir);
        grupo.MapPost("/{id:int}/iniciar", Iniciar);
        grupo.MapPut("/sessao/{id:guid}", RegistrarSeries);
        grupo.MapDelete("/sessao/{id:guid}", Cancelar);
    }

    private static object ParaDto(Ficha f) => new { f.Id, Plano = f.Ler() };
    private static object ParaDto(SessaoTreino s) => new { s.Id, InicioUtc = DateTime.SpecifyKind(s.InicioUtc, DateTimeKind.Utc), Plano = s.Plano(), Series = s.Series(), s.Versao };
    internal static IResult Conflito() => Erro.Status(409, "A sessão mudou em outra aba. Atualize a página para continuar.");

    private static async Task<IResult> Listar(ClaimsPrincipal usuario, BancoDeDados db)
    {
        var uid = usuario.UsuarioId();
        var fichas = await db.Fichas.AsNoTracking().Where(f => f.UsuarioId == uid).OrderByDescending(f => f.Id).ToListAsync();
        var sessao = await db.SessoesTreino.AsNoTracking().SingleOrDefaultAsync(s => s.UsuarioId == uid);
        return Results.Ok(new { Biblioteca.Exercicios, Fichas = fichas.Select(ParaDto), Sessao = sessao is null ? null : ParaDto(sessao) });
    }

    private static async Task<IResult> Salvar(int? id, PlanoTreino plano, int uid, BancoDeDados db)
    {
        if (!Biblioteca.FichaValida(plano))
            return Erro.Invalido("Confira o nome e os exercícios. Use de 1 a 20 séries, de 1 a 999 repetições e carga opcional de 0 a 2.000 kg.");
        var ficha = id is null ? new Ficha { UsuarioId = uid }
            : await db.Fichas.SingleOrDefaultAsync(f => f.Id == id && f.UsuarioId == uid);
        if (ficha is null) return Results.NotFound();
        ficha.PlanoJson = JsonSerializer.Serialize(plano with { Nome = plano.Nome.Trim() });
        if (id is null) db.Fichas.Add(ficha);
        await db.SaveChangesAsync();
        return Results.Ok(ParaDto(ficha));
    }

    private static async Task<IResult> Excluir(int id, ClaimsPrincipal usuario, BancoDeDados db)
    {
        var uid = usuario.UsuarioId();
        var n = await db.Fichas.Where(f => f.Id == id && f.UsuarioId == uid).ExecuteDeleteAsync();
        return n > 0 ? Results.NoContent() : Results.NotFound();
    }

    private static async Task<IResult> Iniciar(int id, ClaimsPrincipal usuario, BancoDeDados db)
    {
        var uid = usuario.UsuarioId();
        await using var transacao = await db.Database.BeginTransactionAsync();
        var ficha = await db.Fichas.SingleOrDefaultAsync(f => f.Id == id && f.UsuarioId == uid);
        if (ficha is null) return Results.NotFound();
        if (await db.SessoesTreino.AnyAsync(s => s.UsuarioId == uid))
            return Erro.Status(409, "Já existe um treino em andamento. Retome ou descarte antes de iniciar outro.");
        var sessao = new SessaoTreino { Id = Guid.NewGuid(), UsuarioId = uid, InicioUtc = DateTime.UtcNow, PlanoJson = ficha.PlanoJson };
        db.SessoesTreino.Add(sessao);
        await db.SaveChangesAsync();
        await transacao.CommitAsync();
        return Results.Ok(ParaDto(sessao));
    }

    private static async Task<IResult> RegistrarSeries(Guid id, ProgressoReq req, ClaimsPrincipal usuario, BancoDeDados db)
    {
        var uid = usuario.UsuarioId();
        var sessao = await db.SessoesTreino.SingleOrDefaultAsync(s => s.UsuarioId == uid && s.Id == id);
        if (sessao is null) return Results.NotFound();
        if (sessao.Versao != req.Versao) return Conflito();
        if (!Biblioteca.SeriesValidas(sessao.Plano(), req.Series))
            return Erro.Invalido("Confira as séries, repetições e cargas preenchidas.");
        sessao.SeriesJson = JsonSerializer.Serialize(req.Series);
        sessao.Versao++;
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateConcurrencyException) { return Conflito(); }
        return Results.Ok(ParaDto(sessao));
    }

    private static async Task<IResult> Cancelar(Guid id, int versao, ClaimsPrincipal usuario, BancoDeDados db)
    {
        var uid = usuario.UsuarioId();
        var n = await db.SessoesTreino.Where(s => s.UsuarioId == uid && s.Id == id && s.Versao == versao).ExecuteDeleteAsync();
        return n > 0 ? Results.NoContent() : Conflito();
    }
}
