using System.Text.Json;

namespace DoceControle.Api.Dominio;

public record Exercicio(string Codigo, string Nome, string Grupo, string Equipamento, string Video);
public record Movimento(string Codigo, int Series, int Repeticoes, double? CargaKg);
public record SerieFeita(string Codigo, int Numero, int Repeticoes, double? CargaKg);
public record Execucao(string Nome, List<SerieFeita> Series);
public record PlanoTreino(string Nome, List<Movimento> Exercicios);

public class Ficha
{
    public int Id { get; set; }
    public int UsuarioId { get; set; }
    public string PlanoJson { get; set; } = "";
    public PlanoTreino Ler() => JsonSerializer.Deserialize<PlanoTreino>(PlanoJson)!;
}

// A ficha é copiada ao iniciar. Alterações posteriores não afetam a sessão ou o diário.
public class SessaoTreino
{
    public Guid Id { get; set; }
    public int UsuarioId { get; set; }
    public DateTime InicioUtc { get; set; }
    public string PlanoJson { get; set; } = "";
    public string SeriesJson { get; set; } = "[]";
    public int Versao { get; set; }
    public PlanoTreino Plano() => JsonSerializer.Deserialize<PlanoTreino>(PlanoJson)!;
    public List<SerieFeita> Series() => JsonSerializer.Deserialize<List<SerieFeita>>(SeriesJson)!;
}

public static class Biblioteca
{
    public static readonly Exercicio[] Exercicios =
    [
        new("agachamento", "Agachamento livre", "Pernas", "Peso corporal", "iD2M2PPTzto"),
        new("supino", "Supino reto com halteres", "Peito", "Halteres e banco", "fbupGf-T4KM"),
        new("remada", "Remada unilateral", "Costas", "Halter e banco", "1jVhayykw_4"),
        new("lateral", "Elevação lateral", "Ombros", "Halteres", "ewU_guoThdo"),
        new("rosca", "Rosca direta", "Bíceps", "Halteres", "u4PIzfhxLts"),
        new("corda", "Tríceps na corda", "Tríceps", "Polia alta", "iVRwRt3CHwo"),
        new("ponte", "Ponte de glúteos", "Glúteos", "Peso corporal", "Luvxb1b_Thw"),
        new("bicicleta", "Abdominal bicicleta", "Abdômen", "Peso corporal", "ZQdFeVgOlKg"),
        new("puxada", "Puxada frontal", "Costas", "Polia alta", "yzlQK3s-a_Y"),
        new("flexao", "Flexão de braços", "Peito", "Peso corporal", "lkvSelJ0tQ8"),
        new("desenvolvimento", "Desenvolvimento sentado", "Ombros", "Halteres e banco", "JWlDz1qaMr0"),
        new("avanco", "Avanço", "Pernas", "Peso corporal", "1p6q08JWevE"),
        new("extensora", "Cadeira extensora", "Pernas", "Máquina", "YD_C9XJY5S8"),
        new("sumo", "Agachamento sumô", "Glúteos", "Halter", "zDoaba5FO1o"),
        new("panturrilha", "Elevação de panturrilhas", "Pernas", "Peso corporal", "cklp_Xh5V8M"),
        new("martelo", "Rosca martelo", "Bíceps", "Halteres", "BZ8iJaL4hN0"),
    ];

    private static bool ValoresValidos(int repeticoes, double? carga) =>
        repeticoes is >= 1 and <= 999 && carga is null or >= 0 and <= 2000;

    public static bool FichaValida(PlanoTreino plano) =>
        plano.Nome?.Trim().Length is >= 1 and <= 60 &&
        plano.Exercicios is { Count: > 0 } itens && itens.Count <= Exercicios.Length &&
        itens.All(m => m is not null && Exercicios.Any(e => e.Codigo == m.Codigo)
            && m.Series is >= 1 and <= 20 && ValoresValidos(m.Repeticoes, m.CargaKg))
        && itens.DistinctBy(m => m.Codigo).Count() == itens.Count;

    public static bool SeriesValidas(PlanoTreino plano, List<SerieFeita>? feitas) =>
        feitas is not null && feitas.Count <= plano.Exercicios.Sum(e => e.Series) &&
        feitas.All(s => s is not null && ValoresValidos(s.Repeticoes, s.CargaKg)
            && plano.Exercicios.Any(m => m.Codigo == s.Codigo && s.Numero >= 1 && s.Numero <= m.Series))
        && feitas.DistinctBy(s => (s.Codigo, s.Numero)).Count() == feitas.Count;
}
