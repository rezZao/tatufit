import { useId, useState } from 'react'
import type { Dia } from '../api'
import { fmt, gramas } from '../util'

type Nutriente = 'carbo' | 'proteina' | 'gordura' | 'fibra'

function fontes(dia: Dia, chave: Nutriente) {
  const alimentos = new Map<number, { nome: string; valor: number | null }>()
  const registros = [...dia.refeicoes.flatMap(r => r.registros), ...dia.outrosRegistros]
  for (const registro of registros) {
    for (const item of registro.itens) {
      const anterior = alimentos.get(item.alimentoId)
      const valor = item[chave]
      alimentos.set(item.alimentoId, {
        nome: item.nome,
        valor: valor == null ? null : (anterior?.valor ?? 0) + valor,
      })
    }
  }
  return [...alimentos.entries()].sort(([, a], [, b]) => (b.valor ?? -1) - (a.valor ?? -1))
}

export function Macros({ dia }: { dia: Dia }) {
  const [aberto, selecionar] = useState<Nutriente | null>(null)
  const id = useId()
  const dados = [
    { chave: 'carbo', nome: 'Carboidratos', valor: dia.carboConsumido, meta: dia.carboLimite, limite: true },
    { chave: 'proteina', nome: 'Proteínas', valor: dia.proteinaConsumida, meta: dia.proteinaMeta, limite: false },
    { chave: 'gordura', nome: 'Gorduras', valor: dia.gorduraConsumida, meta: dia.gorduraMeta, limite: true },
    { chave: 'fibra', nome: 'Fibras', valor: dia.fibraConsumida, meta: dia.fibraMeta, limite: false },
  ] as const
  const atual = dados.find(n => n.chave === aberto)
  const lista = aberto ? fontes(dia, aberto) : []
  return (
    <section className="cartao nutrientes" aria-labelledby={id + '-titulo'}>
      <h2 id={id + '-titulo'}>Nutrientes do dia</h2>
      <p className="texto-apoio">Selecione um círculo para ver os alimentos.</p>
      <div className="aneis">
        {dados.map(({ chave, nome, valor, meta, limite }) => {
          const parcial = chave === 'fibra' && dia.fibraIncompleta
          const semValor = valor == null || (parcial && valor === 0)
          const proporcao = meta && !semValor ? valor / meta : null
          const acima = limite && meta != null && valor > meta
          return (
            <button type="button" key={chave} className={'nutriente nutriente-' + chave}
              aria-expanded={aberto === chave} aria-controls={id}
              onClick={() => selecionar(aberto === chave ? null : chave)}>
              <span className="mini-anel">
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <circle cx="24" cy="24" r="21" stroke="var(--borda)" />
                  {proporcao != null && proporcao > 0 && (
                    <circle cx="24" cy="24" r="21" stroke="var(--cor)" strokeLinecap="round"
                      pathLength="100" strokeDasharray={Math.min(100, proporcao * 100) + ' 100'}
                      transform="rotate(-90 24 24)" />
                  )}
                </svg>
                {proporcao == null ? '—' : proporcao > 9.99 ? '>999%' : Math.floor(proporcao * 100 + 1e-9) + '%'}
              </span>
              <strong>{nome}</strong>
              <span>{semValor ? 'Sem dados' : gramas(valor)}</span>
              <small>{meta == null ? 'Sem meta' : (limite ? 'Até ' : 'Meta de ') + gramas(meta)}</small>
              {acima && <small className="excesso">{fmt(valor - meta)} g acima</small>}
              {parcial && !semValor && <small>Parcial</small>}
            </button>
          )
        })}
      </div>
      <div id={id} hidden={!atual} className="fontes-nutriente">
        {atual && <>
          <strong>{atual.nome} por alimento</strong>
          {aberto === 'fibra' && dia.fibraIncompleta &&
            <p className="texto-apoio">O total considera apenas os alimentos com fibras informadas.</p>}
          {lista.length === 0 ? <p className="texto-apoio">Nenhum alimento registrado.</p> :
            <ul>{lista.map(([codigo, item]) => (
              <li key={codigo}><span>{item.nome}</span><b>{item.valor == null ? 'Sem dados' : gramas(item.valor)}</b></li>
            ))}</ul>}
        </>}
      </div>
    </section>
  )
}
