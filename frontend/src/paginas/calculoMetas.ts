// Cálculo do quiz de metas. Só funções puras: o teste em Node importa este arquivo direto,
// então ele não usa enum nem outra sintaxe que o Node não consiga remover dos tipos.
// Decisões de Lucas (17/12/2026): calorias, proteína e carboidratos opcionais; objetivo em
// percentual do gasto; respostas não ficam guardadas; casos sensíveis calculam com aviso.

export type Objetivo = 'perder' | 'manter' | 'ganhar'
export type Sexo = 'feminino' | 'masculino'
export type Atividade = 'pouco' | 'leve' | 'ativo' | 'muito'
export type Cuidado = 'gestacao' | 'condicao' | 'transtorno'

export interface RespostasQuiz {
  objetivo: Objetivo
  sexo: Sexo
  idade: number
  alturaCm: number
  pesoKg: number
  atividade: Atividade
  controlarCarbo: boolean
  cuidados: Cuidado[]
}

export interface ResultadoQuiz {
  basal: number
  gasto: number
  metaCalorias: number
  metaProteina: number
  metaGordura: number | null
  metaFibra: number
  limiteCarbo: number | null
  avisos: string[]
}

// Limites de entrada do quiz (técnicos, não recomendações).
export const limitesQuiz = {
  idade: { minimo: 14, maximo: 100 },
  alturaCm: { minimo: 120, maximo: 230 },
  pesoKg: { minimo: 30, maximo: 300 },
} as const

// Fatores de atividade usuais com a equação de Mifflin-St Jeor. Aqui descrevem a rotina sem os
// treinos, porque os treinos registrados entram na meta pelo percentual configurado em Metas.
export const fatoresAtividade: Record<Atividade, number> = { pouco: 1.2, leve: 1.375, ativo: 1.55, muito: 1.725 }

export const ajusteObjetivo: Record<Objetivo, number> = { perder: 0.8, manter: 1, ganhar: 1.1 }

export const proteinaPorKg: Record<Objetivo, number> = { perder: 1.6, manter: 1.2, ganhar: 1.6 }

// Parcela inicial das calorias destinada a carboidratos quando a pessoa quer acompanhar um limite.
export const parcelaCarbo = 0.45

export const caloriasBaixas = 1200

export function respostasValidas(r: Pick<RespostasQuiz, 'idade' | 'alturaCm' | 'pesoKg'>): boolean {
  const dentro = (valor: number, { minimo, maximo }: { minimo: number; maximo: number }) =>
    Number.isFinite(valor) && valor >= minimo && valor <= maximo
  return dentro(r.idade, limitesQuiz.idade) && dentro(r.alturaCm, limitesQuiz.alturaCm) && dentro(r.pesoKg, limitesQuiz.pesoKg)
}

// Taxa metabólica basal de Mifflin-St Jeor (1990): 10 × peso + 6,25 × altura − 5 × idade, +5 ou −161.
export function taxaBasal(r: Pick<RespostasQuiz, 'sexo' | 'idade' | 'alturaCm' | 'pesoKg'>): number {
  return 10 * r.pesoKg + 6.25 * r.alturaCm - 5 * r.idade + (r.sexo === 'masculino' ? 5 : -161)
}

export function calcularMetas(r: RespostasQuiz): ResultadoQuiz {
  if (!respostasValidas(r)) throw new RangeError('Respostas fora dos limites do quiz.')
  const basal = taxaBasal(r)
  const gasto = basal * fatoresAtividade[r.atividade]
  // Arredonda para dezenas: a estimativa não tem precisão de unidade.
  const metaCalorias = Math.round((gasto * ajusteObjetivo[r.objetivo]) / 10) * 10
  const metaProteina = Math.min(500, Math.round(r.pesoKg * proteinaPorKg[r.objetivo]))
  // Referências e limites da estimativa em docs/REGRAS.md. Sem somar treino ou contar fibras de novo.
  const metaFibra = Math.max(25, Math.round(metaCalorias * 14 / 1000))
  const disponivel = metaCalorias - 4 * metaProteina
  const gorduraKcal = Math.min(0.30 * metaCalorias, disponivel - parcelaCarbo * metaCalorias)
  const carboKcal = disponivel - gorduraKcal
  const compativel = gorduraKcal >= metaCalorias * (r.idade < 18 ? 0.25 : 0.20)
    && carboKcal <= metaCalorias * 0.65 && carboKcal <= 4000
  const metaGordura = compativel ? Math.round(gorduraKcal / 9) : null
  const limiteCarbo = compativel && r.controlarCarbo ? Math.round(carboKcal / 4) : null

  const avisos: string[] = []
  if (r.idade < 18)
    avisos.push('A fórmula foi criada para adultos. Para menores de 18 anos, as metas devem ser definidas com um profissional de saúde.')
  if (r.cuidados.includes('gestacao'))
    avisos.push('Na gestação e na amamentação, as necessidades mudam. Confirme as metas com quem acompanha o seu pré-natal ou pós-parto.')
  if (r.cuidados.includes('condicao'))
    avisos.push('Com uma condição de saúde em acompanhamento, como diabetes ou doença renal, valide as metas com o seu médico ou nutricionista.')
  if (r.cuidados.includes('transtorno'))
    avisos.push('Com histórico de transtorno alimentar, metas numéricas podem fazer mal. Converse com a sua equipe de saúde antes de usá-las.')
  if (!compativel)
    avisos.push('A estimativa de proteína e as calorias deixam a divisão fora das faixas de referência. Revise as metas com um nutricionista antes de definir gorduras e carboidratos.')
  if (metaCalorias < caloriasBaixas)
    avisos.push(`A meta ficou abaixo de ${caloriasBaixas.toLocaleString('pt-BR')} kcal. Valores tão baixos devem ter acompanhamento profissional.`)

  return { basal: Math.round(basal), gasto: Math.round(gasto), metaCalorias, metaProteina, limiteCarbo, metaGordura, metaFibra, avisos }
}

export interface RefeicaoSugerida {
  nome: string
  horario: string
}

const refeicoesPadrao: (RefeicaoSugerida & { aPartirDe: number })[] = [
  { nome: 'Café da manhã', horario: '07:00', aPartirDe: 3 },
  { nome: 'Lanche da manhã', horario: '10:00', aPartirDe: 5 },
  { nome: 'Almoço', horario: '12:30', aPartirDe: 3 },
  { nome: 'Lanche da tarde', horario: '15:30', aPartirDe: 4 },
  { nome: 'Jantar', horario: '19:00', aPartirDe: 3 },
  { nome: 'Ceia', horario: '21:30', aPartirDe: 6 },
]

// De 3 a 6 refeições, em ordem de horário. Os nomes e horários podem ser editados no formulário.
export function refeicoesParaQuantidade(quantidade: number): RefeicaoSugerida[] {
  const n = Math.min(6, Math.max(3, Math.round(quantidade)))
  return refeicoesPadrao.filter((r) => r.aPartirDe <= n).map(({ nome, horario }) => ({ nome, horario }))
}
