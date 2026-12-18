import { useState } from 'react'
import { api } from '../api'
import { Aviso, Carregando } from '../componentes/Base'
import { dataCurta, dataIso, fmt, gramas, useDados } from '../util'
import { ResumoPeriodo, TabelaHistorico } from './Historico'

export function RelatorioPagina() {
  const [periodo, setPeriodo] = useState(14)
  const { dados: r, erro } = useDados(() => api.relatorio(dataIso(), periodo), [periodo])

  return (
    <>
      <div className="nao-imprimir">
        <h1>Relatório alimentar</h1>
        <div className="abas" role="group" aria-label="Período do relatório">
          {[7, 14, 30, 90].map((n) => (
            <button key={n} type="button" aria-pressed={periodo === n} onClick={() => setPeriodo(n)}>
              {n} dias
            </button>
          ))}
        </div>
        <p>
          <button className="botao" onClick={() => window.print()} disabled={!r}>
            Imprimir ou salvar em PDF
          </button>
        </p>
      </div>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {!r ? (
        !erro && <Carregando />
      ) : (
        <article className="relatorio">
          <header>
            <h2>TatuFit · Relatório de acompanhamento</h2>
            <p>
              <strong>{r.nome}</strong> · {dataCurta(r.de)} a {dataCurta(r.ate)} ({r.dias.length} dias) · emitido em{' '}
              {new Date().toLocaleDateString('pt-BR')}
            </p>
            <p className="texto-apoio">
              Dados informados pelo próprio usuário. Os valores são aproximados. A meta de calorias inclui o ajuste dos treinos de cada dia.
            </p>
          </header>

          <section>
            <h3>Metas no fim do período</h3>
            {r.planoAlimentarVigente ? (
              <ul>
                {r.planoAlimentarVigente.metaCaloriasDia !== null && <li>Meta base de {fmt(r.planoAlimentarVigente.metaCaloriasDia)} kcal</li>}
                {r.planoAlimentarVigente.limiteCarboDia !== null && <li>Limite diário de carboidratos: {gramas(r.planoAlimentarVigente.limiteCarboDia)}</li>}
                {r.planoAlimentarVigente.metaProteinaDia !== null && (
                  <li>Meta diária de proteínas: {gramas(r.planoAlimentarVigente.metaProteinaDia)}</li>
                )}
                  {r.planoAlimentarVigente.metaGorduraDia != null && <li>Limite diário de gorduras de {gramas(r.planoAlimentarVigente.metaGorduraDia)}</li>}
                  {r.planoAlimentarVigente.metaFibraDia != null && <li>Meta diária de fibras de {gramas(r.planoAlimentarVigente.metaFibraDia)}</li>}
                <li>
                  Refeições:{' '}
                  {r.planoAlimentarVigente.refeicoes.map((m) => m.limiteCarbo === null ? m.nome + " (" + m.horario + ")" : `${m.nome} (${m.horario}, ${fmt(m.limiteCarbo)} g)`).join('; ')}
                </li>
                <li>Em vigor desde {dataCurta(r.planoAlimentarVigente.vigenteDesde)}</li>
              </ul>
            ) : (
              <p>Nenhuma meta cadastrada.</p>
            )}
          </section>

          <section>
            <h3>Resumo do período</h3>
            <ResumoPeriodo dias={r.dias} />
          </section>

          <section>
            <h3>Dia a dia</h3>
            <TabelaHistorico dias={r.dias} />
          </section>

          <footer>
            <p className="texto-apoio">{r.avisoOrientacao}</p>
          </footer>
        </article>
      )}
    </>
  )
}
