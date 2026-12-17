using DoceControle.Api.Servicos;

namespace DoceControle.Api.Servicos.IA;

// a IA só transcreve o que está no documento: não define metas

public record RefeicaoLida(string? Nome, string? Horario, double? LimiteCarbo);

public record PlanoAlimentarLido(
    double? LimiteCarboDia, double? MetaProteinaDia,
    double? JejumMaxHoras, List<RefeicaoLida>? Refeicoes, string? Observacao);

public record RefeicaoLidaDto(string Nome, string? Horario, double? LimiteCarbo);

public record PlanoAlimentarLidoDto(
    double? LimiteCarboDia, double? MetaProteinaDia, int? JejumMaxMin,
    List<RefeicaoLidaDto> Refeicoes, string? Observacao);

public record PlanoAlimentarLidoRespostaDto(PlanoAlimentarLidoDto Leitura, int? UsosRestantes);

public static class SaneadorPlanoAlimentar
{
    public static PlanoAlimentarLidoDto Sanear(PlanoAlimentarLido lida)
    {
        var limite = Faixa(lida.LimiteCarboDia, 1, 1000);
        int? jejum = lida.JejumMaxHoras is { } horas && double.IsFinite(horas)
            ? (int)Math.Round(horas * 60)
            : null;
        if (jejum is < 30 or > 720) jejum = null;

        var refeicoes = (lida.Refeicoes ?? [])
            .Select(r => new { Nome = r.Nome?.Trim() ?? "", r.Horario, r.LimiteCarbo })
            .Where(r => r.Nome.Length is >= 1 and <= 40)
            .Take(Dominio.Regras.MaxRefeicoesPorDia)
            .Select(r => new RefeicaoLidaDto(
                r.Nome,
                Formatos.LerHora(r.Horario, out var h) ? Formatos.Hora(h) : null,
                Faixa(r.LimiteCarbo, 0, 1000)))
            .ToList();

        var observacao = lida.Observacao?.Trim();
        return new PlanoAlimentarLidoDto(
            limite, Faixa(lida.MetaProteinaDia, 1, 500), jejum, refeicoes,
            string.IsNullOrEmpty(observacao) ? null : observacao[..Math.Min(300, observacao.Length)]);
    }

    private static double? Faixa(double? valor, double min, double max) =>
        valor is { } v && double.IsFinite(v) && v >= min && v <= max ? Math.Round(v, 1) : null;
}
