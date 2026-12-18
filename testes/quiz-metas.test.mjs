// Cálculo do quiz de metas (frontend/src/paginas/calculoMetas.ts).
// Execução: node --test testes/quiz-metas.test.mjs  (Node 22.18+ remove os tipos do .ts sozinho)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  calcularMetas,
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
  const ganhar = calcularMetas({ ...base, objetivo: 'ganhar', sexo: 'masculino', idade: 16, alturaCm: 180, pesoKg: 68, atividade: 'pouco', controlarCarbo: false })
  assert.equal(ganhar.basal, 1730)
  assert.equal(ganhar.metaCalorias, 2280) // 2076 × 1,1 = 2283,6
  assert.equal(ganhar.metaProteina, 109)
})

test('casos sensíveis calculam com aviso', () => {
  const r = calcularMetas({ ...base, idade: 16, cuidados: ['gestacao', 'condicao', 'transtorno'] })
  assert.ok(r.metaCalorias > 0)
  assert.equal(r.avisos.length, 4)
  assert.match(r.avisos[0], /menores de 18/)
  const baixa = calcularMetas({ ...base, idade: 70, alturaCm: 150, pesoKg: 42, atividade: 'pouco' })
  assert.ok(baixa.metaCalorias < 1200)
  assert.match(baixa.avisos.at(-1), /abaixo de 1\.200 kcal/)
})

test('limites de entrada', () => {
  assert.equal(respostasValidas({ idade: 13, alturaCm: 165, pesoKg: 70 }), false)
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
  assert.match(r.avisos.join(' '), /faixas de referência/)
})
