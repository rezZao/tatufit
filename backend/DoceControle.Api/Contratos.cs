using DoceControle.Api.Dominio;

namespace DoceControle.Api;

// horários trafegam como "HH:mm" e datas como "yyyy-MM-dd"; a hora dos registros é a local do navegador, sem fuso

public record Erro(string Mensagem, string? Codigo = null)
{
    public static IResult Invalido(string mensagem, string? codigo = null) =>
        Results.BadRequest(new Erro(mensagem, codigo));

    public static IResult Status(int status, string mensagem, string? codigo = null) =>
        Results.Json(new Erro(mensagem, codigo), statusCode: status);
}

// Conta
public record CadastroReq(
    string? Nome, string? Email, string? Senha, bool ConsentimentoDadosSaude, bool ConsentimentoIA, string? ProvedorIA,
    bool MaiorDeIdade = false, int VersaoTermos = 0);
public record EntrarReq(string? Email, string? Senha);
public record ConsentimentoIAReq(bool Consentir, string? ProvedorIA);
public record ExcluirContaReq(string? Senha);
public record NomeReq(string? Nome);
public record EmailReq(string? Email, string? Senha);
public record SenhaReq(string? SenhaAtual, string? NovaSenha);
public record TermosReq(int VersaoTermos, bool MaiorDeIdade, bool ConsentimentoDadosSaude);
public record IaEstadoDto(bool Configurada, bool Consentida, int? LimiteDiario, int UsosHoje, bool FotoLiberada);
public record ContaDto(
    string Nome, string Email, Plano Plano, DateTime ConsentimentoEm, bool TemPlanoAlimentar,
    IaEstadoDto Ia, bool PagamentoSimulado, int MinutosSessao, bool TermosPendentes = false);

// Metas da dieta
public record MetaReq(string? Nome, string? Horario, double? LimiteCarbo);
public record PlanoAlimentarReq(
    double? LimiteCarboDia, double? MetaCaloriasDia, int? PercentualTreino, double? MetaProteinaDia,
    bool DivisaoPersonalizada, List<MetaReq>? Refeicoes, string? Hoje, double? MetaGorduraDia = null, double? MetaFibraDia = null,
    MetaPerdaPeso? MetaPerda = null);
public record MetaDto(string Nome, string Horario, double? LimiteCarbo, double? MetaProteina);
public record PlanoAlimentarDto(
    int Id, string VigenteDesde, double? LimiteCarboDia, double? MetaCaloriasDia, int? PercentualTreino,
    double? MetaProteinaDia, bool DivisaoPersonalizada, List<MetaDto> Refeicoes, double? MetaGorduraDia = null, double? MetaFibraDia = null,
    MetaPerdaPeso? MetaPerda = null);


// Alimentos
public record AlimentoDto(
    int Id, string Nome, string Categoria, double CarboPor100g, double ProteinaPor100g, double GorduraPor100g,
    double PorcaoPadraoG, string PorcaoDescricao, OrigemAlimento Origem, string? CodigoBarras, bool Proprio, double CaloriasPor100g, double? FibraPor100g = null);

public record NovoAlimentoReq(
    string? Nome, string? Categoria, double CarboPor100g, double ProteinaPor100g, double GorduraPor100g, double PorcaoPadraoG,
    string? PorcaoDescricao, OrigemAlimento Origem, string? CodigoBarras, double? CaloriasPor100g, double? FibraPor100g = null);

public record PropostaAlimentoDto(
    string Nome, string Categoria, double? CarboPor100g, double? ProteinaPor100g, double? GorduraPor100g, double PorcaoPadraoG,
    string PorcaoDescricao, OrigemAlimento Origem, string? CodigoBarras, string? Observacao, double? CaloriasPor100g, double? FibraPor100g = null);

public record CodigoBarrasDto(AlimentoDto? Existente, PropostaAlimentoDto? Proposta);

public record EstimativaAnterior(string Nome, string Categoria, double? CarboPor100g, double? ProteinaPor100g,
    double? GorduraPor100g, double? FibraPor100g, double? CaloriasPor100g, double PorcaoPadraoG, string PorcaoDescricao);
public record SugestaoAlimentoTextoReq(string? Descricao, EstimativaAnterior? Anterior = null);
public record SugestaoAlimentoFotoReq(string? ImagemBase64, string? Descricao, EstimativaAnterior? Anterior = null);

// Refeições
public record ItemReq(int AlimentoId, double QuantidadeG, bool DaSugestao);
public record RefeicaoReq(DateTime DataHora, string? Refeicao, List<ItemReq>? Itens, int? SugestaoId);
public record ItemDto(
    int AlimentoId, string Nome, double QuantidadeG, double Carbo, double Proteina, double Gordura, bool DaIA, double Calorias, double? Fibra);
public record RegistroRefeicaoDto(
    int Id, DateTime DataHora, string Refeicao, double TotalCarbo, double TotalProteina, double TotalGordura,
    List<ItemDto> Itens, double TotalCalorias, double TotalFibra, bool FibraIncompleta);
public record RefeicaoGravadaDto(RegistroRefeicaoDto Registro, List<string> Avisos);

// Dia (painel e dieta)
public record RefeicaoDoDiaDto(
    string Nome, string Horario, double? LimiteCarbo, double? MetaProteina,
    double CarboConsumido, double ProteinaConsumida, double GorduraConsumida, double? CarboRestante, bool LimiteUltrapassado,
    List<RegistroRefeicaoDto> Registros, List<PorcaoExemplo> Exemplos, double CaloriasConsumidas,
    double FibraConsumida, bool FibraIncompleta);
public record DiaDto(
    string Data, PlanoAlimentarDto? PlanoAlimentar,
    double CarboConsumido, double? CarboLimite, double? CarboRestante, bool LimiteUltrapassado,
    double ProteinaConsumida, double? ProteinaMeta, double GorduraConsumida,
    List<RefeicaoDoDiaDto> Refeicoes, List<RegistroRefeicaoDto> OutrosRegistros,
    string AvisoOrientacao, double CaloriasConsumidas, double? MetaFinal, double AjusteTreino, List<TreinoDto> Treinos,
    double? GorduraMeta, double? FibraMeta, double FibraConsumida, bool FibraIncompleta);

// Histórico e relatório
public record DiaHistoricoDto(
    string Data, double CarboConsumido, double? CarboLimite, bool LimiteUltrapassado,
    double ProteinaConsumida, double? ProteinaMeta, double GorduraConsumida, int Refeicoes, double CaloriasConsumidas, double? MetaFinal, double AjusteTreino,
    double? GorduraMeta, double? FibraMeta, double FibraConsumida, bool FibraIncompleta);
public record RelatorioDto(
    string Nome, string De, string Ate, PlanoAlimentarDto? PlanoAlimentarVigente, List<DiaHistoricoDto> Dias,
    string AvisoOrientacao);

// IA
public record SugestaoTextoReq(string? Descricao, int? Acrescentar = null);
public record SugestaoFotoReq(string? ImagemBase64, int? Acrescentar = null, string? Descricao = null);
public record RespostaSugestaoReq(string? Descricao, string? ImagemBase64, int Inicio, int Quantidade);
public record ItemRevistoDto(int? PosicaoAnterior, double QuantidadeG, ItemSugeridoDto? Novo);
public record RevisaoDto(List<ItemRevistoDto> Itens, bool Alterada, int? UsosRestantes);
public record ItemSugeridoDto(
    string Descricao, double QuantidadeG, AlimentoDto? Alimento, double? Carbo, double? Proteina, double? Gordura,
    PropostaAlimentoDto? Proposta = null, double? Fibra = null);
public record SugestaoDto(int Id, EntradaIA Entrada, List<ItemSugeridoDto> Itens, int? UsosRestantes);
public record AlimentoEstimadoDto(PropostaAlimentoDto Proposta, int? UsosRestantes);

public record TreinoReq(DateTime DataHora, string? Atividade, string? Intensidade, int Minutos,
    double? PesoKg, double? CaloriasInformadas, Guid? SessaoId = null, int? Versao = null);
public record TreinoDto(int Id, DateTime DataHora, string Atividade, string Intensidade, int Minutos,
    double? PesoKg, double CaloriasAtivas, Execucao? Execucao);

public record ProgressoReq(int Versao, List<SerieFeita> Series);
