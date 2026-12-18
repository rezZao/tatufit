using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using MongoDB.Driver;

namespace DoceControle.Api.Servicos;

// Prazo de guarda decidido por Lucas em 18/12/2026 (docs/LGPD.md): os contadores de uso da IA com mais de 30 dias
// e as sugestões da IA já confirmadas, anteriores à exclusão na confirmação, são apagados ao iniciar a API e uma vez
// por dia. Os demais dados da conta ficam até ela ser excluída.
public sealed class LimpezaDados(BancoDeDados db, ILogger<LimpezaDados> log) : BackgroundService
{
    public const int DiasContadorIA = 30;

    public static async Task<(long Contadores, long Sugestoes)> ExecutarAsync(
        BancoDeDados db, DateOnly hoje, CancellationToken ct = default)
    {
        // A data do contador é texto aaaa-mm-dd, que se ordena como data.
        var contadores = await db.UsosIA.DeleteManyAsync(
            Builders<UsoIA>.Filter.Lt(x => x.Data, hoje.AddDays(-DiasContadorIA)), ct);
        var sugestoes = await db.SugestoesIA.DeleteManyAsync(s => s.Confirmada, ct);
        return (contadores.DeletedCount, sugestoes.DeletedCount);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var relogio = new PeriodicTimer(TimeSpan.FromDays(1));
        do
        {
            try
            {
                await ExecutarAsync(db, Formatos.Hoje(), stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                // Uma falha de rede não derruba a API; a limpeza tenta de novo no dia seguinte ou no próximo início.
                log.LogWarning("Limpeza do prazo de guarda não concluída ({Tipo}).", ex.GetType().Name);
            }
        } while (await relogio.WaitForNextTickAsync(stoppingToken));
    }
}
