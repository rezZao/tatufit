using DoceControle.Api.Servicos;

namespace DoceControle.Api.Servicos.IA;

// a IA só transcreve o que está no documento: não define metas

public record RefeicaoLida(string? Nome, string? Horario, double? LimiteCarbo);

public record PlanoAlimentarLido(
    double? MetaCaloriasDia, double? LimiteCarboDia, double? MetaProteinaDia,
    List<RefeicaoLida>? Refeicoes, string? Observacao, double? MetaGorduraDia = null, double? MetaFibraDia = null);

public record RefeicaoLidaDto(string Nome, string? Horario, double? LimiteCarbo);

public record PlanoAlimentarLidoDto(
    double? MetaCaloriasDia, double? LimiteCarboDia, double? MetaProteinaDia,
    List<RefeicaoLidaDto> Refeicoes, string? Observacao, double? MetaGorduraDia = null, double? MetaFibraDia = null);

public record PlanoAlimentarLidoRespostaDto(PlanoAlimentarLidoDto Leitura, int? UsosRestantes);

public static class SaneadorPlanoAlimentar
{
    public static PlanoAlimentarLidoDto Sanear(PlanoAlimentarLido lida)
    {
        var limite = Faixa(lida.LimiteCarboDia, 1, 1000);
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
            Faixa(lida.MetaCaloriasDia, 1, 50000), limite, Faixa(lida.MetaProteinaDia, 1, 500), refeicoes,
            string.IsNullOrEmpty(observacao) ? null : observacao[..Math.Min(300, observacao.Length)],
            Faixa(lida.MetaGorduraDia, 1, 500), Faixa(lida.MetaFibraDia, 1, 200));
    }

    private static double? Faixa(double? valor, double min, double max) =>
        valor is { } v && double.IsFinite(v) && v >= min && v <= max ? Math.Round(v, 1) : null;
}
