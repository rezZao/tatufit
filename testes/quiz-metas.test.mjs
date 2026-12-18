// Cálculo do quiz de metas (frontend/src/paginas/calculoMetas.ts).
// Execução: node --test testes/quiz-metas.test.mjs  (Node 22.18+ remove os tipos do .ts sozinho)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  calcularMetas,
  conferirEstrategias,
  erroDistribuicao,
  erroQuilos,
  distribuicaoValida,
  erroPrazo,
  diasEntre,
  redistribuir,
  treinoValido,
  refeicoesParaQuantidade,
  respostasValidas,
  taxaBasal,
} from '../frontend/src/paginas/calculoMetas.ts'

const base = {
  objetivo: 'perder',
  sexo: 'feminino',
  idade: 35,
  alturaCm: 165,
  pesoKg: 70,
  atividade: 'ativo',
  controlarCarbo: true,
  cuidados: [],
}

test('Mifflin-St Jeor por sexo', () => {
  // 10 × 70 + 6,25 × 165 − 5 × 35 = 1556,25
  assert.equal(taxaBasal(base), 1556.25 - 161)
  assert.equal(taxaBasal({ ...base, sexo: 'masculino' }), 1556.25 + 5)
})

test('perder: −20% do gasto, proteína 1,6 g/kg, carboidratos 45% das kcal', () => {
  const r = calcularMetas(base)
  assert.equal(r.basal, 1395)
  assert.equal(r.gasto, 2163) // 1395,25 × 1,55
  assert.equal(r.metaCalorias, 1730) // 2162,6 × 0,8 = 1730,1 → dezena
  assert.equal(r.metaProteina, 112)
  assert.equal(r.limiteCarbo, 195) // 1730 × 0,45 / 4 = 194,6
  assert.deepEqual(r.avisos, [])
})

test('manter e ganhar, sem limite de carboidratos', () => {
  const manter = calcularMetas({ ...base, objetivo: 'manter', controlarCarbo: false })
  assert.equal(manter.metaCalorias, 2160)
  assert.equal(manter.metaProteina, 84) // 1,2 g/kg
  assert.equal(manter.limiteCarbo, null)
  const ganhar = calcularMetas({ ...base, objetivo: 'ganhar', sexo: 'masculino', idade: 18, alturaCm: 180, pesoKg: 68, atividade: 'pouco', controlarCarbo: false })
  assert.equal(ganhar.basal, 1720)
  assert.equal(ganhar.metaCalorias, 2270) // 2064 × 1,1 = 2270,4
  assert.equal(ganhar.metaProteina, 109)
})

test('casos sensíveis calculam com aviso', () => {
  const r = calcularMetas({ ...base, cuidados: ['gestacao', 'condicao', 'transtorno'] })
  assert.ok(r.metaCalorias > 0)
  assert.equal(r.avisos.length, 3)
  assert.match(r.avisos[0], /gestação/)
  const baixa = calcularMetas({ ...base, idade: 70, alturaCm: 150, pesoKg: 42, atividade: 'pouco' })
  assert.ok(baixa.metaCalorias < 1200)
  assert.match(baixa.bloqueio, /abaixo de 1\.200 kcal/)
})

test('limites de entrada', () => {
  assert.equal(respostasValidas({ idade: 13, alturaCm: 165, pesoKg: 70 }), false)
  // Só maiores de 18 anos (decisão de Lucas em 18/12/2026).
  assert.equal(respostasValidas({ idade: 17, alturaCm: 165, pesoKg: 70 }), false)
  assert.equal(respostasValidas({ idade: 18, alturaCm: 165, pesoKg: 70 }), true)
  assert.throws(() => calcularMetas({ ...base, idade: 17 }), RangeError)
  assert.equal(respostasValidas({ idade: 35, alturaCm: 231, pesoKg: 70 }), false)
  assert.equal(respostasValidas({ idade: 35, alturaCm: 165, pesoKg: NaN }), false)
  assert.equal(respostasValidas({ idade: 100, alturaCm: 120, pesoKg: 300 }), true)
  assert.throws(() => calcularMetas({ ...base, pesoKg: 20 }), RangeError)
  // Proteína nunca passa do limite do formulário (500 g).
  assert.ok(calcularMetas({ ...base, objetivo: 'ganhar', pesoKg: 300 }).metaProteina <= 500)
})

test('refeições sugeridas por quantidade, em ordem de horário', () => {
  assert.deepEqual(refeicoesParaQuantidade(3).map((r) => r.nome), ['Café da manhã', 'Almoço', 'Jantar'])
  assert.deepEqual(refeicoesParaQuantidade(4).map((r) => r.horario), ['07:00', '12:30', '15:30', '19:00'])
  assert.equal(refeicoesParaQuantidade(6).length, 6)
  assert.equal(refeicoesParaQuantidade(9).length, 6)
})

test('gorduras e fibras usam a base, inclusive sem acompanhar carboidratos', () => {
  const r = calcularMetas(base)
  assert.equal(r.metaGordura, 56)
  assert.equal(r.metaFibra, 25)
  const manter = calcularMetas({ ...base, objetivo: 'manter' })
  assert.equal(manter.metaGordura, 72)
  assert.equal(manter.metaFibra, 30)
  assert.equal(manter.limiteCarbo, 294)
  const sem = calcularMetas({ ...base, objetivo: 'manter', controlarCarbo: false })
  assert.equal(sem.metaFibra, manter.metaFibra)
  assert.equal(sem.metaGordura, manter.metaGordura)
  assert.equal(sem.limiteCarbo, null)
})

test('um perfil incompatível não gera limites negativos', () => {
  const r = calcularMetas({ ...base, idade: 100, pesoKg: 300, alturaCm: 120, atividade: 'pouco' })
  assert.equal(r.metaGordura, null)
  assert.equal(r.limiteCarbo, null)
  assert.match(r.bloqueio, /40%/)
  assert.deepEqual(r.avisos, [])
})

const treino = { modalidade: 'misto', sessoes: 3, minutos: 40, intensidade: 'moderada' }

test('preservar massa e recompor usam o treino sem somar suas calorias', () => {
  const preservar = calcularMetas({ ...base, objetivo: 'preservar', treino })
  const semTreino = calcularMetas({ ...base, objetivo: 'preservar' })
  assert.equal(preservar.gasto, semTreino.gasto)
  assert.equal(preservar.metaCalorias, semTreino.metaCalorias)
  assert.equal(preservar.metaProteina, 140)
  assert.equal(semTreino.metaProteina, 126)
  assert.equal(preservar.bloqueio, null)
  const recompor = calcularMetas({ ...base, objetivo: 'recompor', treino, prazo: { quilos: 4, dias: 7 } })
  assert.equal(recompor.metaCalorias, 2160)
  assert.equal(recompor.metaProteina, 126)
  assert.equal(recompor.prazoLimitado, false)
})

test('treinos exigem duração e frequência inteiras e diferenciam o estímulo', () => {
  for (const invalido of [{ sessoes: 0 }, { minutos: 481 }, { minutos: 1.5 }, { sessoes: NaN }])
    assert.equal(treinoValido({ ...treino, ...invalido }), false)
  for (const curto of [{ minutos: 15 }, { intensidade: 'leve' }, { modalidade: 'cardio' }, { sessoes: 1 }])
    assert.equal(calcularMetas({ ...base, treino: { ...treino, ...curto } }).proteinaKg, 1.6)
  assert.equal(calcularMetas({ ...base, treino }).proteinaKg, 1.8)
})

test('prazo e déficit definem a base sem ultrapassar o corte escolhido antes de arredondar', () => {
  const prazo = { quilos: 4, dias: 70 }
  const gradual = calcularMetas({ ...base, prazo, deficit: 'gradual' })
  const moderado = calcularMetas({ ...base, prazo, deficit: 'moderado' })
  assert.equal(gradual.metaCalorias, 1950)
  assert.equal(gradual.ajuste, -0.1)
  assert.equal(moderado.metaCalorias, 1730)
  assert.equal(moderado.ajuste, -0.2)
  assert.equal(gradual.diasSugeridos, 143)
  assert.equal(moderado.diasSugeridos, 72)
  const longo = calcularMetas({ ...base, prazo: { ...prazo, dias: 140 } })
  assert.equal(longo.metaCalorias, 1940)
  assert.equal(longo.diasSugeridos, null)
  assert.equal(longo.prazoLimitado, false)
})

test('valida objetivo, ritmo semanal, faixas e casos sensíveis', () => {
  for (const [quilos, dias] of [[2, 0], [2, 3.4], [2, 729], [0, 4], [3.33, 20], [Infinity, 10], [4, 35], [22, 490]])
    assert.ok(erroPrazo({ quilos, dias }, 70, 165))
  assert.equal(erroPrazo({ quilos: 3.5, dias: 35 }, 70, 165), null)
  assert.equal(erroPrazo({ quilos: 2.7, dias: 21 }, 100, 165), null)
  for (const situacao of [{ cuidados: ['gestacao'] }, { cuidados: ['transtorno'] }, { cuidados: ['condicao'] }, { pesoKg: 48 }])
    assert.ok(calcularMetas({ ...base, ...situacao }).bloqueio)
})

test('a estratégia muda a distribuição e mantém a energia', () => {
  const normal = calcularMetas(base)
  const proteica = calcularMetas({ ...base, estrategia: 'proteica' })
  const reduzida = calcularMetas({ ...base, estrategia: 'reduzida' })
  assert.ok(proteica.metaProteina > normal.metaProteina)
  assert.ok(reduzida.limiteCarbo < normal.limiteCarbo)
  for (const r of [normal, proteica, reduzida]) {
    assert.equal(r.bloqueio, null)
    assert.ok(Math.abs(4 * (r.metaProteina + r.limiteCarbo) + 9 * r.metaGordura - r.metaCalorias) < 7)
  }
  const limite = calcularMetas({ ...base, treino, objetivo: 'preservar', estrategia: 'proteica' })
  assert.equal(limite.metaProteina, 151)
  assert.equal(limite.bloqueio, null)
})

test('editar porcentagens e gramas recalcula o saldo, inclusive com vírgula já convertida', () => {
  const macros = { proteina: 120, gordura: 60, carbo: 195 }
  const p = redistribuir(1800, macros, 'proteina', 135.5, false)
  assert.deepEqual(p, { proteina: 135.5, gordura: 60, carbo: 179.5 })
  assert.equal(redistribuir(1800, p, 'carbo', 40, true).gordura, 59.8)
  assert.equal(redistribuir(1800, p, 'gordura', 25, true).carbo, 202)
  assert.equal(distribuicaoValida(p, 1800, 70, 35), true)
  assert.equal(distribuicaoValida({ ...p, proteina: 200 }, 1800, 70, 35), false)
  for (const valor of [NaN, Infinity, -1, 0, 9999]) assert.equal(redistribuir(1800, p, 'carbo', valor, false), null)
})

test('datas civis aceitam dias avulsos, virada de ano e ano bissexto', () => {
  assert.equal(diasEntre('2026-12-18', '2027-01-19'), 32)
  assert.equal(diasEntre('2028-02-22', '2028-03-01'), 8)
  assert.equal(diasEntre('2026-03-01', '2026-03-31'), 30)
  for (const dias of [diasEntre('2026-03-01', ''), 6, 729, -3, 0])
    assert.ok(erroPrazo({ quilos: 0.5, dias }, 70, 165))
  for (const dias of [7, 8, 32, 728]) assert.equal(erroPrazo({ quilos: 0.5, dias }, 70, 165), null)
  const r = calcularMetas({ ...base, prazo: { quilos: 1, dias: 32 } })
  assert.equal(r.metaCalorias, 1920)
  assert.notEqual(r.metaCalorias, calcularMetas({ ...base, prazo: { quilos: 1, dias: 35 } }).metaCalorias)
})

test('a prévia distingue o prazo válido da estratégia incompatível e preserva as respostas', () => {
  const r = { ...base, treino, objetivo: 'preservar', atividade: 'leve', estrategia: 'proteica',
    prazo: { quilos: 5, dias: 100 }, deficit: 'moderado' }
  const opcoes = conferirEstrategias(r)
  assert.match(opcoes.proteica.erro, /154 g.*40,3%.*1.530 kcal.*40%/)
  assert.equal(opcoes.proteica.resultado.bloqueio, opcoes.proteica.erro)
  assert.equal(opcoes.equilibrada.erro, null)
  assert.equal(opcoes.equilibrada.resultado.metaProteina, 133)
  assert.equal(opcoes.equilibrada.resultado.metaCalorias, opcoes.proteica.resultado.metaCalorias)
  assert.equal(r.estrategia, 'proteica')
  assert.equal(r.prazo.dias, 100)
  const limite = conferirEstrategias({ ...r, prazo: { quilos: 5, dias: 101 } })
  assert.equal(limite.proteica.resultado.metaCalorias, 1540)
  assert.equal(limite.proteica.erro, null) // exatamente 40%
  assert.equal(conferirEstrategias({ ...r, deficit: 'gradual' }).proteica.erro, null)
  assert.equal(conferirEstrategias({ ...r, prazo: undefined }).proteica.erro, opcoes.proteica.erro)
})

test('a prévia mantém bloqueios para todas as estratégias e confere os quilos antes da data', () => {
  const bloqueado = calcularMetas({ ...base, treino, atividade: 'leve', objetivo: 'preservar', cuidados: ['condicao'] })
  assert.equal(bloqueado.avisos.length, 1)
  assert.match(bloqueado.avisos[0], /condição de saúde/)
  assert.match(erroQuilos(0, 70, 165), /0,1/)
  assert.match(erroQuilos(30, 70, 165), /peso final/)
  for (const situacao of [{ cuidados: ['condicao'] }, { idade: 100, pesoKg: 300, alturaCm: 120, atividade: 'pouco' }]) {
    const opcoes = conferirEstrategias({ ...base, ...situacao })
    assert.ok(Object.values(opcoes).every(o => o.erro))
  }
})

test('o editor identifica o nutriente fora da faixa', () => {
  const d = { proteina: 140, gordura: 60, carbo: 225 }
  for (const [campo, nome] of [['proteina', /proteína/], ['gordura', /gordura/], ['carbo', /carboidratos/]])
    assert.match(erroDistribuicao({ ...d, [campo]: 10 }, 2000, 70, 35), nome)
  assert.equal(distribuicaoValida({ ...d, carbo: NaN }, 2000, 70, 35), false)
})
