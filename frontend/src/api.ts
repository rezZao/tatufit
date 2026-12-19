// Cliente da API em C#. Os tipos espelham o arquivo Contratos.cs do backend.

export type Plano = 'Gratuito' | 'Premium'
export type EntradaIA = 'Texto' | 'Foto'

export interface IaEstado {
  configurada: boolean
  consentida: boolean
  limiteDiario: number | null
  usosHoje: number
  fotoLiberada: boolean
}

export interface Conta {
  nome: string
  email: string
  plano: Plano
  consentimentoEm: string
  temPlanoAlimentar: boolean
  ia: IaEstado
  pagamentoSimulado: boolean
  minutosSessao: number
  /** Conta criada antes da política de privacidade atual: precisa declarar a maioridade e aceitar o texto novo. */
  termosPendentes: boolean
}

/** Versão da política de privacidade e do consentimento. Igual a Termos.Versao em EndpointsConta.cs. */
export const versaoTermos = 1

/** Mínimo para senhas novas. Igual a EndpointsConta.SenhaMinima. */
export const senhaMinima = 12

export interface Exercicio {
  codigo: string
  nome: string
  grupo: string
  equipamento: string
  busca: string
  video: string | null
}

export interface MovimentoPlanejado {
  codigo: string
  series: number
  repeticoes: number
  cargaKg: number | null
}

export type Serie = Omit<MovimentoPlanejado, 'series'> & { numero: number }
export type PlanoTreino = { nome: string; exercicios: MovimentoPlanejado[] }
export type Ficha = { id: number; plano: PlanoTreino }
export type Sessao = { id: string; inicioUtc: string; plano: PlanoTreino; series: Serie[]; versao: number }
export type Biblioteca = { exercicios: Exercicio[]; fichas: Ficha[]; sessao: Sessao | null }

export interface TreinoEnvio {
  sessaoId?: string
  versao?: number
  dataHora: string
  atividade: string
  intensidade: string
  minutos: number
  pesoKg: number | null
  caloriasInformadas: number | null
}

export interface Treino extends Omit<TreinoEnvio, 'caloriasInformadas'> {
  id: number
  execucao: { nome: string; series: Serie[] } | null
  caloriasAtivas: number
}

export type Atividades = Record<string, Record<string, number>>

export interface Meta {
  nome: string
  horario: string
  limiteCarbo: number | null
  metaProteina: number | null
}

export type MetaPerda = { quilos: number; inicio: string } & (
  | { fim: string }
  | { semanas: number } // Planos antigos
)

export interface PlanoAlimentar {
  metaPerda: MetaPerda | null
  id: number
  vigenteDesde: string
  metaCaloriasDia: number | null
  percentualTreino: number | null
  limiteCarboDia: number | null
  metaFibraDia: number | null
  metaGorduraDia: number | null
  metaProteinaDia: number | null
  divisaoPersonalizada: boolean
  refeicoes: Meta[]
}

export interface PlanoAlimentarEnvio {
  metaPerda: MetaPerda | null
  metaCaloriasDia: number | null
  percentualTreino: number | null
  limiteCarboDia: number | null
  metaFibraDia: number | null
  metaGorduraDia: number | null
  metaProteinaDia: number | null
  divisaoPersonalizada: boolean
  refeicoes: { nome: string; horario: string; limiteCarbo: number | null }[]
  hoje: string
}

export type OrigemAlimento = 'Base' | 'Manual' | 'IA' | 'CodigoBarras'

export interface Alimento {
  id: number
  nome: string
  categoria: string
  carboPor100g: number
  proteinaPor100g: number
  fibraPor100g: number | null
  gorduraPor100g: number
  porcaoPadraoG: number
  porcaoDescricao: string
  origem: OrigemAlimento
  codigoBarras: string | null
  caloriasPor100g: number
  proprio: boolean
}

export interface NovoAlimento {
  caloriasPor100g: number | null
  nome: string
  categoria: string | null
  carboPor100g: number
  proteinaPor100g: number
  fibraPor100g: number | null
  gorduraPor100g: number
  porcaoPadraoG: number
  porcaoDescricao: string | null
  origem: Exclude<OrigemAlimento, 'Base'>
  codigoBarras: string | null
}

export interface PropostaAlimento {
  caloriasPor100g: number | null
  nome: string
  categoria: string
  carboPor100g: number | null
  proteinaPor100g: number | null
  fibraPor100g: number | null
  gorduraPor100g: number | null
  porcaoPadraoG: number
  porcaoDescricao: string
  origem: OrigemAlimento
  codigoBarras: string | null
  observacao: string | null
}

export interface ResultadoCodigoBarras {
  existente: Alimento | null
  proposta: PropostaAlimento | null
}

export interface PlanoAlimentarLido {
  metaCaloriasDia: number | null
  limiteCarboDia: number | null
  metaFibraDia: number | null
  metaGorduraDia: number | null
  metaProteinaDia: number | null
  refeicoes: { nome: string; horario: string | null; limiteCarbo: number | null }[]
  observacao: string | null
}

export interface ItemRegistro {
  alimentoId: number
  nome: string
  quantidadeG: number
  carbo: number
  proteina: number
  fibra: number | null
  gordura: number
  calorias: number
  daIA: boolean
}

export interface RegistroRefeicao {
  id: number
  dataHora: string
  refeicao: string
  totalCalorias: number
  totalCarbo: number
  totalProteina: number
  totalFibra: number
  fibraIncompleta: boolean
  totalGordura: number
  itens: ItemRegistro[]
}

export interface RefeicaoEnvio {
  dataHora: string
  refeicao: string
  itens: { alimentoId: number; quantidadeG: number; daSugestao: boolean }[]
  sugestaoId: number | null
}

export interface RefeicaoGravada {
  registro: RegistroRefeicao
  avisos: string[]
}

export interface PorcaoExemplo {
  alimentoId: number
  nome: string
  porcao: string
  porcaoG: number
  carbo: number
  proteina: number
}

export interface RefeicaoDoDia {
  nome: string
  horario: string
  limiteCarbo: number | null
  metaProteina: number | null
  caloriasConsumidas: number
  carboConsumido: number
  proteinaConsumida: number
  fibraConsumida: number
  fibraIncompleta: boolean
  gorduraConsumida: number
  carboRestante: number | null
  limiteUltrapassado: boolean
  registros: RegistroRefeicao[]
  exemplos: PorcaoExemplo[]
}

export interface Dia {
  treinos: Treino[]
  data: string
  planoAlimentar: PlanoAlimentar | null
  caloriasConsumidas: number
  carboConsumido: number
  ajusteTreino: number
  metaFinal: number | null
  carboLimite: number | null
  carboRestante: number | null
  limiteUltrapassado: boolean
  proteinaConsumida: number
  gorduraMeta: number | null
  fibraMeta: number | null
  proteinaMeta: number | null
  fibraConsumida: number
  fibraIncompleta: boolean
  gorduraConsumida: number
  refeicoes: RefeicaoDoDia[]
  outrosRegistros: RegistroRefeicao[]
  avisoOrientacao: string
}

export interface DiaHistorico {
  data: string
  caloriasConsumidas: number
  carboConsumido: number
  ajusteTreino: number
  metaFinal: number | null
  carboLimite: number | null
  limiteUltrapassado: boolean
  proteinaConsumida: number
  gorduraMeta: number | null
  fibraMeta: number | null
  proteinaMeta: number | null
  fibraConsumida: number
  fibraIncompleta: boolean
  gorduraConsumida: number
  refeicoes: number
}

export interface Relatorio {
  nome: string
  de: string
  ate: string
  planoAlimentarVigente: PlanoAlimentar | null
  dias: DiaHistorico[]
  avisoOrientacao: string
}

export interface ItemSugerido {
  descricao: string
  quantidadeG: number
  alimento: Alimento | null
  carbo: number | null
  proteina: number | null
  fibra: number | null
  gordura: number | null
  /** Alimento fora do catálogo, com valores típicos estimados pela IA. */
  proposta: PropostaAlimento | null
}

export interface Sugestao {
  id: number
  entrada: EntradaIA
  itens: ItemSugerido[]
  usosRestantes: number | null
}

interface Revisao {
  itens: { posicaoAnterior: number | null; quantidadeG: number; novo: ItemSugerido | null }[]
  alterada: boolean
  usosRestantes: number | null
}

function contextoAlimento(p?: PropostaAlimento) {
  if (!p) return
  const { nome, categoria, carboPor100g, proteinaPor100g, gorduraPor100g, fibraPor100g, caloriasPor100g, porcaoPadraoG, porcaoDescricao } = p
  return { nome, categoria, carboPor100g, proteinaPor100g, gorduraPor100g, fibraPor100g, caloriasPor100g, porcaoPadraoG, porcaoDescricao }
}

export class ErroApi extends Error {
  status: number
  codigo?: string

  constructor(mensagem: string, status: number, codigo?: string) {
    super(mensagem)
    this.status = status
    this.codigo = codigo
  }
}

export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof ErroApi) return erro.message
  return 'Não foi possível falar com o servidor. Confira a sua conexão e tente de novo.'
}

async function chamar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const resposta = await fetch('/api' + caminho, {
    method: metodo,
    headers: corpo === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    credentials: 'same-origin',
  })

  if (resposta.status === 401 && !caminho.startsWith('/conta/entrar')) {
    window.dispatchEvent(new Event('sessao-encerrada'))
  }

  const texto = await resposta.text()
  let dados: unknown
  try {
    dados = texto ? JSON.parse(texto) : undefined
  } catch {
    dados = undefined
  }

  if (!resposta.ok) {
    const erro = dados as { mensagem?: string; codigo?: string } | undefined
    const padrao =
      resposta.status === 429
        ? 'Muitas tentativas. Aguarde um minuto e tente de novo.'
        : resposta.status === 413
          ? 'O arquivo enviado é grande demais. Use uma foto menor ou menos páginas.'
          : 'Não foi possível concluir. Tente de novo.'
    throw new ErroApi(erro?.mensagem ?? padrao, resposta.status, erro?.codigo)
  }
  return dados as T
}

// Salva no aparelho o arquivo JSON com os dados da conta, com o nome enviado pela API.
async function baixarDados(): Promise<void> {
  const resposta = await fetch('/api/conta/exportar', { credentials: 'same-origin' })
  if (resposta.status === 401) window.dispatchEvent(new Event('sessao-encerrada'))
  if (!resposta.ok) throw new ErroApi('Não foi possível gerar o arquivo com os seus dados. Tente de novo.', resposta.status)
  const nome = /filename="?([^";]+)/.exec(resposta.headers.get('content-disposition') ?? '')?.[1] ?? 'tatufit-meus-dados.json'
  const endereco = URL.createObjectURL(await resposta.blob())
  const link = document.createElement('a')
  link.href = endereco
  link.download = nome
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(endereco), 1000)
}

const q = (parametros: Record<string, string | number | undefined>) => {
  const pares = Object.entries(parametros).filter(([, v]) => v !== undefined && v !== '')
  return pares.length ? '?' + pares.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&') : ''
}

export const api = {
  biblioteca: () => chamar<Biblioteca>('GET', '/fichas'),
  gravarFicha: (plano: PlanoTreino, id?: number) =>
    chamar<Ficha>(id ? 'PUT' : 'POST', id ? '/fichas/' + id : '/fichas', plano),
  excluirFicha: (id: number) => chamar<void>('DELETE', '/fichas/' + id),
  iniciar: (id: number) => chamar<Sessao>('POST', '/fichas/' + id + '/iniciar'),
  registrarSeries: (sessao: Sessao, series: Serie[]) =>
    chamar<Sessao>('PUT', '/fichas/sessao/' + sessao.id, { versao: sessao.versao, series }),
  descartarSessao: (sessao: Sessao) =>
    chamar<void>('DELETE', '/fichas/sessao/' + sessao.id + '?versao=' + sessao.versao),
  atividades: () => chamar<Atividades>('GET', '/treinos/atividades'),
  gravarTreino: (dados: TreinoEnvio, id?: number) =>
    chamar<Treino>(id ? 'PUT' : 'POST', id ? '/treinos/' + id : '/treinos', dados),
  excluirTreino: (id: number) => chamar<void>('DELETE', '/treinos/' + id),
  conta: () => chamar<Conta>('GET', '/conta'),
  cadastrar: (dados: {
    nome: string
    email: string
    senha: string
    consentimentoDadosSaude: boolean
    consentimentoIA: boolean
    maiorDeIdade: boolean
  }) => chamar<void>('POST', '/conta/cadastro', { ...dados, provedorIA: 'Groq', versaoTermos }),
  entrar: (email: string, senha: string) => chamar<void>('POST', '/conta/entrar', { email, senha }),
  sair: () => chamar<void>('POST', '/conta/sair'),
  consentirIA: (consentir: boolean) => chamar<void>('PUT', '/conta/consentimento-ia', { consentir, provedorIA: 'Groq' }),
  excluirConta: (senha: string) => chamar<void>('POST', '/conta/excluir', { senha }),
  aceitarTermos: (maiorDeIdade: boolean, consentimentoDadosSaude: boolean) =>
    chamar<void>('POST', '/conta/termos', { versaoTermos, maiorDeIdade, consentimentoDadosSaude }),
  mudarNome: (nome: string) => chamar<void>('PUT', '/conta/nome', { nome }),
  mudarEmail: (email: string, senha: string) => chamar<void>('PUT', '/conta/email', { email, senha }),
  mudarSenha: (senhaAtual: string, novaSenha: string) => chamar<void>('PUT', '/conta/senha', { senhaAtual, novaSenha }),
  baixarDados,
  assinar: () => chamar<void>('POST', '/assinatura/assinar'),
  cancelarAssinatura: () => chamar<void>('POST', '/assinatura/cancelar'),

  metas: (data: string) => chamar<PlanoAlimentar | null>('GET', '/metas' + q({ data })),
  salvarMetas: (dados: PlanoAlimentarEnvio) => chamar<PlanoAlimentar>('PUT', '/metas', dados),

  alimentos: (busca: string, limite = 12) => chamar<Alimento[]>('GET', '/alimentos' + q({ busca, limite })),
  criarAlimento: (dados: NovoAlimento) => chamar<Alimento>('POST', '/alimentos', dados),
  excluirAlimento: (id: number) => chamar<void>('DELETE', `/alimentos/${id}`),
  buscarCodigo: (codigo: string) =>
    chamar<ResultadoCodigoBarras>('GET', `/alimentos/codigo/${encodeURIComponent(codigo)}`),

  dia: (data: string) => chamar<Dia>('GET', '/dia' + q({ data })),
  historico: (ate: string, dias: number) => chamar<DiaHistorico[]>('GET', '/historico' + q({ ate, dias })),
  relatorio: (ate: string, dias: number) => chamar<Relatorio>('GET', '/relatorio' + q({ ate, dias })),

  refeicao: (id: number) => chamar<RegistroRefeicao>('GET', `/refeicoes/${id}`),
  criarRefeicao: (dados: RefeicaoEnvio) => chamar<RefeicaoGravada>('POST', '/refeicoes', dados),
  atualizarRefeicao: (id: number, dados: RefeicaoEnvio) => chamar<RefeicaoGravada>('PUT', `/refeicoes/${id}`, dados),
  excluirRefeicao: (id: number) => chamar<void>('DELETE', `/refeicoes/${id}`),

  sugerirPorTexto: (descricao: string, acrescentar: number | null = null) =>
    chamar<Sugestao>('POST', '/ia/sugestoes/texto', { descricao, acrescentar }),
  sugerirPorFoto: (imagemBase64: string, descricao: string, acrescentar: number | null) =>
    chamar<Sugestao>('POST', '/ia/sugestoes/foto', { imagemBase64, descricao, acrescentar }),
  responderSugestao: (id: number, inicio: number, quantidade: number, descricao: string, imagemBase64?: string) =>
    chamar<Revisao>('POST', `/ia/sugestoes/${id}/responder`, { inicio, quantidade, descricao, imagemBase64 }),
  descartarSugestao: (id: number, manter = 0) => chamar<void>('DELETE', `/ia/sugestoes/${id}?manter=${manter}`),
  estimarAlimento: (descricao: string, imagemBase64?: string, anterior?: PropostaAlimento) =>
    chamar<{ proposta: PropostaAlimento; usosRestantes: number | null }>('POST', imagemBase64 ? '/ia/alimentos/foto' : '/ia/alimentos/texto',
      { descricao, imagemBase64, anterior: contextoAlimento(anterior) }),
  lerPlanoAlimentar: (paginasBase64: string[]) =>
    chamar<{ leitura: PlanoAlimentarLido; usosRestantes: number | null }>('POST', '/ia/plano-alimentar', {
      paginasBase64,
      confirmaEnvio: true,
    }),
}
