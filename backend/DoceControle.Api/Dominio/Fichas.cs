using System.Text.Json;

namespace DoceControle.Api.Dominio;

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
    public static readonly Exercicio[] Exercicios = CatalogoExercicios.Todos;
    private static readonly HashSet<string> Codigos = Exercicios.Select(e => e.Codigo).ToHashSet();

    private static bool ValoresValidos(int repeticoes, double? carga) =>
        repeticoes is >= 1 and <= 999 && carga is null or >= 0 and <= 2000;

    public static bool FichaValida(PlanoTreino plano) =>
        plano.Nome?.Trim().Length is >= 1 and <= 60 &&
        plano.Exercicios is { Count: > 0 } itens && itens.Count <= Exercicios.Length &&
        itens.All(m => m is not null && Codigos.Contains(m.Codigo)
            && m.Series is >= 1 and <= 20 && ValoresValidos(m.Repeticoes, m.CargaKg))
        && itens.DistinctBy(m => m.Codigo).Count() == itens.Count;

    public static bool SeriesValidas(PlanoTreino plano, List<SerieFeita>? feitas) =>
        feitas is not null && feitas.Count <= plano.Exercicios.Sum(e => e.Series) &&
        feitas.All(s => s is not null && ValoresValidos(s.Repeticoes, s.CargaKg)
            && plano.Exercicios.Any(m => m.Codigo == s.Codigo && s.Numero >= 1 && s.Numero <= m.Series))
        && feitas.DistinctBy(s => (s.Codigo, s.Numero)).Count() == feitas.Count;
}
