using DoceControle.Api.Dominio;

namespace DoceControle.Api.Servicos.IA;

// Sem alimentoBase, a IA estima um alimento novo com valores típicos por 100 g; a pessoa confere antes de gravar.
public record ItemIdentificado(
    string Descricao, string? AlimentoBase, double QuantidadeG,
    string? NomeNovo = null, string? Categoria = null, double? CarboPor100g = null, double? ProteinaPor100g = null,
    double? GorduraPor100g = null, double? PorcaoPadraoG = null, string? PorcaoDescricao = null, double? FibraPor100g = null,
    string? Acao = null, int? Numero = null);

public record ItemContexto(int Numero, string Nome, double QuantidadeG);

public record ResultadoIA(List<ItemIdentificado> Itens);

public record AlimentoEstimado(
    string Nome, string Categoria, double CarboPor100g, double ProteinaPor100g, double GorduraPor100g, double PorcaoPadraoG,
    string PorcaoDescricao, string? Observacao, double? CaloriasPor100g, double? FibraPor100g = null);

public class IAIndisponivelException(string mensagem, Exception? causa = null) : Exception(mensagem, causa);

public interface IServicoIA
{
    bool Configurada { get; }

    Task<ResultadoIA> IdentificarPorTextoAsync(
        string descricao, IReadOnlyList<Alimento> baseAlimentos, CancellationToken ct);

    Task<ResultadoIA> IdentificarPorFotoAsync(
        byte[] jpegSemMetadados, string? descricao, IReadOnlyList<Alimento> baseAlimentos, CancellationToken ct);

    Task<ResultadoIA> RevisarAsync(string descricao, byte[]? foto, IReadOnlyList<ItemContexto> atuais,
        IReadOnlyList<Alimento> alimentos, CancellationToken ct);

    Task<AlimentoEstimado> EstimarAlimentoPorTextoAsync(string descricao, CancellationToken ct);

    Task<AlimentoEstimado> EstimarAlimentoPorFotoAsync(byte[] jpegSemMetadados, string? descricao, CancellationToken ct);

    Task<PlanoAlimentarLido> LerPlanoAlimentarAsync(IReadOnlyList<byte[]> paginas, CancellationToken ct);
}

public class ServicoIANaoConfigurado : IServicoIA
{
    private static IAIndisponivelException Erro() =>
        new("A IA ainda não foi configurada neste servidor.");

    public bool Configurada => false;

    public Task<ResultadoIA> IdentificarPorTextoAsync(string d, IReadOnlyList<Alimento> b, CancellationToken ct) =>
        throw Erro();

    public Task<ResultadoIA> IdentificarPorFotoAsync(byte[] j, string? d, IReadOnlyList<Alimento> b, CancellationToken ct) =>
        throw Erro();

    public Task<ResultadoIA> RevisarAsync(string d, byte[]? f, IReadOnlyList<ItemContexto> a, IReadOnlyList<Alimento> b, CancellationToken ct) =>
        throw Erro();

    public Task<AlimentoEstimado> EstimarAlimentoPorTextoAsync(string d, CancellationToken ct) => throw Erro();

    public Task<AlimentoEstimado> EstimarAlimentoPorFotoAsync(byte[] j, string? d, CancellationToken ct) =>
        throw Erro();

    public Task<PlanoAlimentarLido> LerPlanoAlimentarAsync(IReadOnlyList<byte[]> paginas, CancellationToken ct) => throw Erro();
}
