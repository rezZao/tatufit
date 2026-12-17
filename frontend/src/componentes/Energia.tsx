import { Link } from 'react-router-dom'
import type { Dia } from '../api'
import { fmt } from '../util'
import { Anel, Icone } from './Base'

export function Energia({ dia }: { dia: Dia }) {
  const base = dia.planoAlimentar?.metaCaloriasDia
  return (
    <section className="cartao energia" aria-label="Balanço de calorias">
      {dia.metaFinal !== null ? (
        <Anel rotulo="Calorias consumidas" valor={dia.caloriasConsumidas} limite={dia.metaFinal} />
      ) : (
        <div className="energia-sem-meta">
          <strong>{fmt(dia.caloriasConsumidas)}</strong>
          kcal consumidas
        </div>
      )}
      <div className="energia-contas">
        <h2>Calorias do dia</h2>
        {dia.metaFinal !== null && base != null ? (
          <dl>
            <div><dt>Meta base</dt><dd>{fmt(base)} kcal</dd></div>
            <div><dt>Treinos {dia.planoAlimentar?.percentualTreino != null && '(' + dia.planoAlimentar.percentualTreino + '%)'}</dt><dd>+{fmt(dia.ajusteTreino)} kcal</dd></div>
            <div><dt>Consumo</dt><dd>{fmt(dia.caloriasConsumidas)} kcal</dd></div>
            <div><dt>Meta final</dt><dd>{fmt(dia.metaFinal)} kcal</dd></div>
          </dl>
        ) : (
          <p>Defina sua meta diária para acompanhar o saldo.</p>
        )}
        <Link className="botao-texto" to="/metas">
          <Icone nome="alvo" tamanho={18} /> {dia.metaFinal === null ? 'Definir metas' : 'Ajustar metas'}
        </Link>
      </div>
    </section>
  )
}
