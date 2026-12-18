import type { MetaPerda } from '../api'
import { fmt, somarDias } from '../util'

export function dataFinal(meta: MetaPerda) {
  return somarDias(meta.inicio, 7 * meta.semanas)
}

export function ritmoSemanal(quilos: number, semanas: number) {
  const ritmo = quilos / semanas
  return (ritmo < 0.1 ? Math.round(1000 * ritmo) + ' g' :
    ritmo.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' kg') + ' por semana'
}

export function MetaPeso({ meta, data, remover }: {
  meta: MetaPerda
  data: string
  remover?: () => void
}) {
  const fim = dataFinal(meta)
  const dias = Math.round((Date.parse(fim) - Date.parse(data)) / 86400000)
  const titulo = dias < 0 ? 'Prazo encerrado' : dias === 0 ? 'Prazo termina hoje'
    : dias === 1 ? 'Falta 1 dia' : 'Faltam ' + dias + ' dias'
  return (
    <section className="meta-peso" aria-label="Meta de peso">
      <div>
        <strong>Perder {fmt(meta.quilos)} kg em {meta.semanas} {meta.semanas === 1 ? 'semana' : 'semanas'}</strong>
        <span>{ritmoSemanal(meta.quilos, meta.semanas)} · até {fim.split('-').reverse().join('/')}</span>
      </div>
      <div>
        <strong>{titulo}</strong>
        {dias <= 0 && <span>Revise as metas para o próximo período.</span>}
      </div>
      {remover && <button type="button" className="botao-texto" onClick={remover}>Remover meta de peso</button>}
    </section>
  )
}
