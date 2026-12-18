import { Macros } from '../componentes/Macros'
import { Energia } from '../componentes/Energia'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { Aviso, Carregando, Icone, Orientacao } from '../componentes/Base'
import { iconeDaRefeicao } from '../icones'
import { dataIso, fmt, textoFibras, useDados } from '../util'

const MAX_IDEIAS = 4

// dieta do dia: o limite é dividido entre as refeições e cada uma abre ao tocar
export function Dieta() {
  const { dados: dia, erro } = useDados(() => api.dia(dataIso()), [])

  if (erro) return <Aviso tipo="erro">{erro}</Aviso>
  if (!dia) return <Carregando />

  if (!dia.planoAlimentar) {
    return (
      <>
        <div className="cabecalho-pagina">
          <h1>Alimentação</h1>
          <Link className="botao" to="/refeicao/nova"><Icone nome="mais" /> Refeição</Link>
        </div>
        <Energia dia={dia} compacto />
        <Macros dia={dia} />
        <Orientacao texto={dia.avisoOrientacao} />
      </>
    )
  }

  const planoAlimentar = dia.planoAlimentar
  // Abre por padrão a próxima refeição do dia (ou a última, se todas já passaram).
  const agora = new Date()
  const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`
  const indice = dia.refeicoes.findIndex((r) => r.horario >= hora)
  const aberta = indice === -1 ? dia.refeicoes.length - 1 : indice

  return (
    <>
      <div className="cabecalho-pagina">
        <h1>Alimentação</h1>
        <Link className="botao" to="/refeicao/nova"><Icone nome="mais" /> Refeição</Link>
      </div>

      <Energia dia={dia} compacto />
      <Macros dia={dia} />
      <section className="plano-resumo">
        <ul className="chips" aria-label="Resumo das metas">
          <li>
            {dia.refeicoes.length} {dia.refeicoes.length === 1 ? 'refeição' : 'refeições'}
          </li>
          {planoAlimentar.limiteCarboDia !== null && <li>{planoAlimentar.divisaoPersonalizada ? 'Divisão ajustada' : 'Partes iguais'}</li>}
        </ul>
      </section>

      <ul className="plano">
        {dia.refeicoes.map((r, i) => (
          <li key={r.nome}>
            <details className="plano-item" name="plano" open={i === aberta || undefined}>
              <summary>
                <span className="refeicao-icone" aria-hidden="true">
                  <Icone nome={iconeDaRefeicao(r.nome)} />
                </span>
                <span className="plano-nome">
                  <strong>{r.nome}</strong>
                  <span className="plano-sub">{r.horario}</span>
                  {/* O estado dos carboidratos fica numa linha própria, sem quebrar ao lado do horário. */}
                  {r.carboRestante !== null && r.carboConsumido > 0 && (
                    <span className={`plano-sub${r.limiteUltrapassado ? ' plano-sub-alerta' : ''}`}>
                      {r.limiteUltrapassado ? (
                        <>
                          <Icone nome="alerta" tamanho={14} /> Acima do limite
                        </>
                      ) : (
                        `Restam ${fmt(r.carboRestante)} g de carboidratos`
                      )}
                    </span>
                  )}
                </span>
                <span className="plano-limite">
                  {fmt(r.caloriasConsumidas)} <small>kcal</small>
                </span>
                <Icone nome="chevron-baixo" tamanho={20} />
              </summary>

              <div className="plano-corpo">
                {r.registros.length > 0 && <p>{textoFibras(r.fibraConsumida, r.fibraIncompleta)} nesta refeição</p>}
                {r.metaProteina !== null && <p className="plano-proteina">Proteínas: {fmt(r.metaProteina)} g</p>}

                {r.limiteCarbo !== null && <p>Limite de carboidratos de {fmt(r.limiteCarbo)} g</p>}
                {r.carboRestante !== null && (r.exemplos.length > 0 ? (
                  <>
                    <p className="plano-titulo">Ideias que cabem</p>
                    <ul className="ideias">
                      {r.exemplos.slice(0, MAX_IDEIAS).map((e) => (
                        <li key={e.alimentoId}>
                          <span>
                            {e.nome}
                            <small>{e.porcao}</small>
                          </span>
                          <b>{fmt(e.carbo)} g</b>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="texto-apoio">
                    {r.carboRestante <= 0
                      ? 'O limite desta refeição já foi atingido.'
                      : 'Nenhuma porção de exemplo cabe no restante desta refeição.'}
                  </p>
                ))}

                <Link
                  className="botao botao-secundario botao-pequeno"
                  to={`/refeicao/nova?data=${dia.data}&refeicao=${encodeURIComponent(r.nome)}`}
                >
                  <Icone nome="mais" tamanho={18} /> Registrar
                </Link>
              </div>
            </details>
          </li>
        ))}
      </ul>

      {dia.carboLimite !== null && <p className="texto-apoio">Cada ideia cabe sozinha no que resta da refeição. Combinando alimentos, some os carboidratos.</p>}
      <Orientacao texto={dia.avisoOrientacao} />
    </>
  )
}
