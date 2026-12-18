import { diasEntre } from './calculoMetas'
import type { MetaPerda } from '../api'
import { fmt, somarDias } from '../util'

export function dataFinal(meta: MetaPerda) {
  return 'fim' in meta ? meta.fim : somarDias(meta.inicio, 7 * meta.semanas)
}

export function dataDaMeta(iso: string) {
  return iso.split('-').reverse().join('/')
}

export function ritmoSemanal(quilos: number, dias: number) {
  const ritmo = 7 * quilos / dias
  return (ritmo < 0.1 ? Math.round(1000 * ritmo) + ' g' :
    ritmo.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' kg') + ' por semana'
}

export function MetaPeso({ meta, data, remover }: {
  meta: MetaPerda
  data: string
  remover?: () => void
}) {
  const fim = dataFinal(meta)
  const dias = diasEntre(data, fim)
  const titulo = dias < 0 ? 'Prazo encerrado' : dias === 0 ? 'Prazo termina hoje'
    : dias === 1 ? 'Falta 1 dia' : 'Faltam ' + dias + ' dias'
  return (
    <section className="meta-peso" aria-label="Meta de peso">
      <div>
        <strong>Perder {fmt(meta.quilos)} kg até {dataDaMeta(fim)}</strong>
        <span>{ritmoSemanal(meta.quilos, diasEntre(meta.inicio, fim))}</span>
      </div>
      <div>
        <strong>{titulo}</strong>
        {dias <= 0 && <span>Revise as metas para o próximo período.</span>}
      </div>
      {remover && <button type="button" className="botao-texto" onClick={remover}>Remover meta de peso</button>}
    </section>
  )
}
