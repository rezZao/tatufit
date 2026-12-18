// Cálculo do quiz de metas. Só funções puras: o teste em Node importa este arquivo direto,
// então ele não usa enum nem outra sintaxe que o Node não consiga remover dos tipos.
export type Objetivo = 'perder' | 'preservar' | 'recompor' | 'manter' | 'ganhar'
export type Estrategia = 'equilibrada' | 'proteica' | 'reduzida' | 'personalizada'
export type Deficit = 'gradual' | 'moderado'
export interface Prazo { quilos: number; dias: number }
export const prazoMinimo = 7
export const prazoMaximo = 104 * 7

// Datas ISO sem hora representam dias do calendário, inclusive na mudança de horário de verão.
export function diasEntre(inicio: string, fim: string): number {
  return (Date.parse(fim) - Date.parse(inicio)) / 86400000
}
export interface RotinaTreino {
  modalidade: 'forca' | 'cardio' | 'misto' | 'outro'
  sessoes: number
  minutos: number
  intensidade: 'leve' | 'moderada' | 'alta'
}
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
  treino?: RotinaTreino
  estrategia?: Estrategia
  deficit?: Deficit
  prazo?: Prazo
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
  proteinaKg: number
  ajuste: number
  carboCalculado: number | null
  bloqueio: string | null
  prazoLimitado: boolean
  diasSugeridos: number | null
}

// Limites de entrada do quiz (técnicos, não recomendações). Desde 18/12/2026 o TatuFit é só para maiores de 18 anos
// (decisão de Lucas). As regras para menores de 18 ficaram no código, sem uso, caso a decisão mude.
export const limitesQuiz = {
  idade: { minimo: 18, maximo: 100 },
  alturaCm: { minimo: 120, maximo: 230 },
  pesoKg: { minimo: 30, maximo: 300 },
} as const

// Fatores de atividade usuais com a equação de Mifflin-St Jeor. Aqui descrevem a rotina sem os
// treinos, porque os treinos registrados entram na meta pelo percentual configurado em Metas.
export const fatoresAtividade: Record<Atividade, number> = { pouco: 1.2, leve: 1.375, ativo: 1.55, muito: 1.725 }

const limiteDeficit: Record<Deficit, number> = { gradual: 0.10, moderado: 0.20 }

export function diasParaRitmo(quilos: number, gasto: number, deficit: Deficit) {
  return Math.ceil(7700 * quilos / (gasto * limiteDeficit[deficit]))
}

export const proteinaPorKg: Record<Objetivo, number> = { perder: 1.6, preservar: 1.8, recompor: 1.6, manter: 1.2, ganhar: 1.6 }

// Parcela inicial das calorias destinada a carboidratos quando a pessoa quer acompanhar um limite.
export const parcelaCarbo = 0.45

export const caloriasBaixas = 1200

export function respostasValidas(r: Pick<RespostasQuiz, 'idade' | 'alturaCm' | 'pesoKg'>): boolean {
  const dentro = (valor: number, { minimo, maximo }: { minimo: number; maximo: number }) =>
    Number.isFinite(valor) && valor >= minimo && valor <= maximo
  return Number.isInteger(r.idade) && dentro(r.idade, limitesQuiz.idade) && dentro(r.alturaCm, limitesQuiz.alturaCm) && dentro(r.pesoKg, limitesQuiz.pesoKg)
}

// Taxa metabólica basal de Mifflin-St Jeor (1990): 10 × peso + 6,25 × altura − 5 × idade, +5 ou −161.
export function taxaBasal(r: Pick<RespostasQuiz, 'sexo' | 'idade' | 'alturaCm' | 'pesoKg'>): number {
  return 10 * r.pesoKg + 6.25 * r.alturaCm - 5 * r.idade + (r.sexo === 'masculino' ? 5 : -161)
}

export const perderPeso = (objetivo: Objetivo) => objetivo === 'perder' || objetivo === 'preservar'

export function treinoValido(t: RotinaTreino): boolean {
  return Number.isInteger(t.sessoes) && t.sessoes >= 1 && t.sessoes <= 14
    && Number.isInteger(t.minutos) && t.minutos >= 1 && t.minutos <= 480
}

export function erroQuilos(quilos: number, peso: number, altura: number): string | null {
  if (!Number.isFinite(quilos) || quilos < 0.1 || quilos > 100 || Math.round(quilos * 10) !== quilos * 10)
    return 'Informe de 0,1 a 100 kg, com até uma casa decimal.'
  if (peso - quilos < 18.5 * (altura / 100) ** 2)
    return 'O peso final ficaria abaixo da faixa de referência para adultos. Revise o objetivo com um profissional.'
  return null
}

export function erroPrazo(p: Prazo, peso: number, altura: number): string | null {
  const erro = erroQuilos(p.quilos, peso, altura)
  if (erro) return erro
  if (!Number.isInteger(p.dias) || p.dias < prazoMinimo || p.dias > prazoMaximo)
    return 'Escolha uma data entre 7 e 728 dias a partir de hoje.'
  const minimo = Math.ceil(7 * p.quilos / Math.min(0.9, peso * 0.01) - 1e-9)
  if (p.dias < minimo)
    return minimo > prazoMaximo ? 'A perda solicitada excede o limite do planejador. Revise o objetivo.'
      : 'Esse ritmo ultrapassa o limite do planejador. Reduza a quantidade ou escolha um prazo de pelo menos ' + minimo + ' dias.'
  return null
}

// Critérios de produto, sem converter frequência planejada em calorias adicionais.
function fatorProteina(r: RespostasQuiz) {
  let fator = proteinaPorKg[r.objetivo]
  const t = r.treino
  if (t) {
    const forca = t.modalidade === 'forca' || t.modalidade === 'misto'
    const regular = t.sessoes >= 2 && t.minutos * t.sessoes >= 90 && t.intensidade !== 'leve'
    if (forca && regular) fator += 0.2
    else if (forca || regular) fator = Math.max(fator, 1.4)
  }
  if (r.estrategia === 'proteica') fator += 0.2
  return Math.min(2.2, Math.round(fator * 10) / 10)
}

export type Macro = 'proteina' | 'gordura' | 'carbo'
export type Distribuicao = Record<Macro, number>
export const energia = { proteina: 4, gordura: 9, carbo: 4 }

// Editar carboidratos preserva proteína. Editar proteínas ou gorduras preserva o outro valor.
export function redistribuir(kcal: number, atual: Distribuicao, campo: Macro, valor: number, percentual: boolean): Distribuicao | null {
  if (!Number.isFinite(kcal) || kcal <= 0 || !Number.isFinite(valor) || valor <= 0) return null
  const gramas = percentual ? kcal * valor / (100 * energia[campo]) : valor
  const novos = { ...atual, [campo]: Math.round(gramas * 10) / 10 }
  const saldo = kcal - 4 * novos.proteina
  if (campo === 'carbo') novos.gordura = Math.round((saldo - 4 * novos.carbo) * 10 / 9) / 10
  else novos.carbo = Math.round((saldo - 9 * novos.gordura) * 10 / 4) / 10
  return Object.values(novos).every(v => Number.isFinite(v) && v >= 1)
    && novos.proteina <= 500 && novos.gordura <= 500 && novos.carbo <= 1000 ? novos : null
}

// Aceita meio grama de diferença por causa do arredondamento da sugestão inicial.
export function erroDistribuicao(d: Distribuicao, kcal: number, peso: number, idade: number): string | null {
  if (![d.proteina, d.gordura, d.carbo, kcal, peso].every(Number.isFinite)) return 'Confira os valores informados.'
  if (d.proteina > peso * 2.4 + 0.5) return 'A proteína ultrapassa o limite de 2,4 g por kg de peso.'
  if (d.proteina * 4 > kcal * 0.35 + 2 || d.proteina * 4 < kcal * 0.10 - 2)
    return 'A proteína ficou fora da faixa de 10% a 35% das calorias.'
  const minimo = idade < 18 ? 25 : 20
  if (d.gordura * 9 < kcal * (minimo / 100) - 4.5 || d.gordura * 9 > kcal * 0.35 + 4.5)
    return 'A gordura ficou fora da faixa de ' + minimo + '% a 35% das calorias.'
  if (d.carbo * 4 < kcal * 0.30 - 2 || d.carbo * 4 > kcal * 0.65 + 2)
    return 'Os carboidratos ficaram fora da faixa de 30% a 65% das calorias.'
  return null
}

export function distribuicaoValida(d: Distribuicao, kcal: number, peso: number, idade: number) {
  return !erroDistribuicao(d, kcal, peso, idade)
}

export function calcularMetas(r: RespostasQuiz): ResultadoQuiz {
  if (!respostasValidas(r)) throw new RangeError('Respostas fora dos limites do quiz.')
  const basal = taxaBasal(r)
  const gasto = basal * fatoresAtividade[r.atividade]
  if (r.treino && !treinoValido(r.treino)) throw new RangeError('Confira a frequência e a duração.')
  const perda = perderPeso(r.objetivo)
  const prazo = perda ? r.prazo : undefined
  const erro = prazo && erroPrazo(prazo, r.pesoKg, r.alturaCm)
  if (erro) throw new RangeError(erro)
  const deficit = r.deficit ?? 'moderado'
  const teto = limiteDeficit[deficit]
  // Conversão aproximada apenas para dimensionar o corte inicial. Não prevê evolução do peso.
  const pedido = prazo ? (7700 * prazo.quilos) / prazo.dias : gasto * teto
  const prazoLimitado = !!prazo && pedido > gasto * teto
  const diasSugeridos = prazo && prazoLimitado ? diasParaRitmo(prazo.quilos, gasto, deficit) : null
  const ajuste = perda ? -Math.min(teto, pedido / gasto) : r.objetivo === 'ganhar' ? 0.10 : 0
  const metaCalorias = Math.round(gasto * (1 + ajuste) / 10) * 10
  const proteinaKg = fatorProteina(r)
  const proteinaPrevista = Math.round(r.pesoKg * proteinaKg)
  const metaProteina = Math.min(500, proteinaPrevista, Math.floor(metaCalorias * 0.35 / 4))
  const metaFibra = Math.max(25, Math.round(metaCalorias * 14 / 1000))
  const disponivel = metaCalorias - 4 * metaProteina
  const reduzida = r.estrategia === 'reduzida'
  const especial = reduzida || r.estrategia === 'proteica' || r.objetivo === 'preservar'
  const gorduraKcal = reduzida ? 0.35 * metaCalorias
    : especial ? Math.min(0.30 * metaCalorias, Math.max(0.20 * metaCalorias, 9 * 0.8 * r.pesoKg))
    : Math.min(0.30 * metaCalorias, disponivel - parcelaCarbo * metaCalorias)
  const carboKcal = disponivel - gorduraKcal
  let incompatibilidade = null
  if (proteinaPrevista * 4 > metaCalorias * 0.40) {
    const valor = proteinaPrevista * 400 / metaCalorias
    const percentual = valor.toLocaleString('pt-BR', { maximumFractionDigits: valor < 40.05 ? 2 : 1 })
    incompatibilidade = `A estimativa inicial de ${proteinaPrevista} g de proteína usaria ${percentual}% das ${metaCalorias.toLocaleString('pt-BR')} kcal. O quiz aceita até 40% nessa etapa.`
  } else if (gorduraKcal < metaCalorias * (r.idade < 18 ? 0.25 : 0.20) || gorduraKcal > 4500)
    incompatibilidade = 'A quantidade de gordura ficou fora dos limites do quiz para esta meta de calorias.'
  else if (carboKcal < metaCalorias * 0.30 || carboKcal > metaCalorias * 0.65 || carboKcal > 4000)
    incompatibilidade = 'Os carboidratos precisam ficar entre 30% e 65% das calorias e até 1.000 g.'
  else if (4 * metaProteina > 0.35 * metaCalorias)
    incompatibilidade = 'A proteína ultrapassou o limite final de 35% das calorias.'
  const compativel = !incompatibilidade
  const metaGordura = compativel ? Math.round(gorduraKcal / 9) : null
  const carboCalculado = compativel ? Math.round(carboKcal / 4) : null
  const limiteCarbo = r.controlarCarbo ? carboCalculado : null

  const avisos: string[] = []
  if (r.idade < 18)
    avisos.push('A fórmula foi criada para adultos. Para menores de 18 anos, as metas devem ser definidas com um profissional de saúde.')
  if (r.cuidados.includes('gestacao'))
    avisos.push('Na gestação e na amamentação, as necessidades mudam. Confirme as metas com quem acompanha o seu pré-natal ou pós-parto.')
  if (r.cuidados.includes('condicao'))
    avisos.push('Com uma condição de saúde em acompanhamento, como diabetes ou doença renal, valide as metas com o seu médico ou nutricionista.')
  if (r.cuidados.includes('transtorno'))
    avisos.push('Com histórico de transtorno alimentar, metas numéricas podem fazer mal. Converse com a sua equipe de saúde antes de usá-las.')
  let bloqueio = null
  if (perda && (r.idade < 18 || r.cuidados.length > 0 || r.pesoKg < 18.5 * (r.alturaCm / 100) ** 2))
    bloqueio = 'Para este perfil, defina a perda de peso com um profissional de saúde. Você pode inserir o plano orientado em Metas.'
  else if (metaCalorias < caloriasBaixas)
    bloqueio = 'A meta ficou abaixo de 1.200 kcal, o mínimo do quiz. Revise o objetivo com um profissional.'
  else if (prazo && metaCalorias >= Math.round(gasto))
    bloqueio = 'Com essa quantidade e esse prazo, a meta arredondada não fica abaixo do gasto estimado. Revise a meta de peso.'
  else bloqueio = incompatibilidade

  if (!bloqueio && prazoLimitado)
    avisos.push('O prazo pedido exigiria um corte maior que o escolhido. Mantivemos o limite de ' + Math.round(teto * 100) + '%. Considere ampliar o prazo.')
  if (!bloqueio && metaProteina < proteinaPrevista)
    avisos.push('A proteína foi limitada a 35% das calorias da base. Revise essa distribuição com um nutricionista.')

  return { basal: Math.round(basal), gasto: Math.round(gasto), metaCalorias, metaProteina, limiteCarbo,
    metaGordura, metaFibra, avisos, proteinaKg, ajuste, carboCalculado, bloqueio, prazoLimitado, diasSugeridos }
}

// A prévia usa as mesmas respostas e os mesmos limites do resultado e do editor.
export function conferirEstrategias(r: RespostasQuiz) {
  function conferir(estrategia: Estrategia) {
    const resultado = calcularMetas({ ...r, estrategia })
    const { metaCalorias, metaProteina, metaGordura, carboCalculado } = resultado
    const erro = resultado.bloqueio ?? (metaGordura != null && carboCalculado != null
      ? erroDistribuicao({ proteina: metaProteina, gordura: metaGordura, carbo: carboCalculado }, metaCalorias, r.pesoKg, r.idade)
      : 'Não foi possível calcular a distribuição.')
    return { resultado, erro }
  }
  return {
    equilibrada: conferir('equilibrada'),
    proteica: conferir('proteica'),
    reduzida: conferir('reduzida'),
    personalizada: conferir('personalizada'),
  }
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
