import { useContaAtiva } from '../conta'
import { Energia } from '../componentes/Energia'
import { useId, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { api, mensagemDeErro, type Dia, type RefeicaoDoDia, type RegistroRefeicao } from '../api'
import { Aviso, Carregando, Icone, Medidor, Orientacao } from '../componentes/Base'
import { iconeDaRefeicao } from '../icones'
import { dataDoDiario, dataIso, dataLonga, fmt, gramas, horaDe, somarDias, useDados } from '../util'

export function SeletorDeDia({ data, aoMudar }: { data: string; aoMudar: (data: string) => void }) {
  const hoje = dataIso()
  return (
    <div className="seletor-dia">
      <button className="botao-icone" disabled={data <= '2000-01-01'} onClick={() => aoMudar(somarDias(data, -1))} aria-label="Dia anterior">
        <Icone nome="seta-esq" />
      </button>
      <div>
        <p className="seletor-dia-titulo">{data === hoje ? 'Hoje' : dataLonga(data)}</p>
        {data === hoje ? (
          <p className="texto-apoio">{dataLonga(data)}</p>
        ) : (
          <button className="botao-texto" onClick={() => aoMudar(hoje)}>
            Voltar para hoje
          </button>
        )}
      </div>
      <button
        className="botao-icone"
        onClick={() => aoMudar(somarDias(data, 1))}
        disabled={data >= hoje}
        aria-label="Dia seguinte"
      >
        <Icone nome="seta-dir" />
      </button>
    </div>
  )
}

function ListaRegistros({ registros, aoMudar }: { registros: RegistroRefeicao[]; aoMudar: () => void }) {
  const [erro, setErro] = useState<string | null>(null)

  async function excluir(r: RegistroRefeicao) {
    if (!window.confirm(`Excluir o registro das ${horaDe(r.dataHora)}?`)) return
    try {
      await api.excluirRefeicao(r.id)
      setErro(null)
      aoMudar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    }
  }

  if (registros.length === 0) return null
  return (
    <>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <ul className="lista-registros">
        {registros.map((r) => (
          <li key={r.id}>
            <div className="registro-linha">
              <span className="registro-hora">{horaDe(r.dataHora)}</span>
              <span className="registro-texto registro-macros">
                <strong>{fmt(r.totalCalorias)} kcal</strong> · {gramas(r.totalCarbo)} carbo · {gramas(r.totalProteina)} prot. · {gramas(r.totalGordura)} gord.
              </span>
              <span className="registro-acoes">
                <Link className="botao-icone" to={`/refeicao/${r.id}`} aria-label={`Editar registro das ${horaDe(r.dataHora)}`}>
                  <Icone nome="lapis" />
                </Link>
                <button className="botao-icone" onClick={() => void excluir(r)} aria-label={`Excluir registro das ${horaDe(r.dataHora)}`}>
                  <Icone nome="lixeira" />
                </button>
              </span>
            </div>
            <ul className="registro-itens">
              {r.itens.map((i, n) => (
                <li key={`${i.alimentoId}-${n}`}>
                  <span>
                    {i.nome} <small>{gramas(i.quantidadeG)}</small>
                  </span>
                  <span className="registro-item-carbo">{gramas(i.carbo)}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </>
  )
}

function Macros({ dia }: { dia: Dia }) {
  return (
    <ul className="macros" aria-label="Macronutrientes do dia">
      <li>
        <span className="macro-icone" aria-hidden="true">
          <Icone nome="carbo" />
        </span>
        <span className="macro-nome">Carboidratos</span>
        <strong>
          {fmt(dia.carboConsumido)}
          {dia.carboLimite !== null ? <small> / {fmt(dia.carboLimite)} g</small> : ' g'}
        </strong>
      </li>
      <li>
        <span className="macro-icone" aria-hidden="true">
          <Icone nome="proteina" />
        </span>
        <span className="macro-nome">Proteínas</span>
        <strong>
          {fmt(dia.proteinaConsumida)}
          {dia.proteinaMeta !== null ? <small> / {fmt(dia.proteinaMeta)} g</small> : ' g'}
        </strong>
      </li>
      <li>
        <span className="macro-icone" aria-hidden="true">
          <Icone nome="gordura" />
        </span>
        <span className="macro-nome">Gorduras</span>
        <strong>{fmt(dia.gorduraConsumida)} g</strong>
      </li>
    </ul>
  )
}

function LinhaRefeicao({ r, data, aoMudar }: { r: RefeicaoDoDia; data: string; aoMudar: () => void }) {
  const [aberta, setAberta] = useState(false)
  const idDetalhes = useId()
  const temRegistro = r.registros.length > 0
  const itens = r.registros.reduce((soma, x) => soma + x.itens.length, 0)
  const para = `/refeicao/nova?data=${data}&refeicao=${encodeURIComponent(r.nome)}`

  return (
    <li className="refeicao">
      <div className="refeicao-topo">
        <span className="refeicao-icone" aria-hidden="true">
          <Icone nome={iconeDaRefeicao(r.nome)} />
        </span>
        <div className="refeicao-nome">
          <h3>{r.nome}</h3>
          <p className={`refeicao-sub${r.limiteUltrapassado ? ' refeicao-sub-alerta' : ''}`}>
            {r.horario} ·{' '}
            {fmt(r.caloriasConsumidas)} kcal
            {r.limiteCarbo === null ? null : r.limiteUltrapassado ? (
              <>
                <Icone nome="alerta" tamanho={16} /> {fmt(r.carboConsumido - r.limiteCarbo)} g acima do limite
              </>
            ) : temRegistro ? (
              <>
                <Icone nome="carbo" tamanho={16} /> {fmt(r.carboConsumido)} de {fmt(r.limiteCarbo)} g
                <span className="so-leitor"> de carboidratos</span>
              </>
            ) : (
              <>
                <Icone nome="carbo" tamanho={16} /> até {fmt(r.limiteCarbo)} g
                <span className="so-leitor"> de carboidratos</span>
              </>
            )}
          </p>
        </div>
        {temRegistro && (
          <button
            type="button"
            className="botao-icone"
            aria-expanded={aberta}
            aria-controls={idDetalhes}
            aria-label={`${aberta ? 'Recolher' : 'Ver'} ${itens === 1 ? 'o item' : `os ${itens} itens`} de ${r.nome}`}
            onClick={() => setAberta((v) => !v)}
          >
            <Icone nome={aberta ? 'recolher' : 'expandir'} />
          </button>
        )}
        <Link className="botao-redondo" to={para} aria-label={`Registrar ${r.nome}`}>
          <Icone nome="mais" />
        </Link>
      </div>
      {temRegistro && (
        <>
          {r.limiteCarbo !== null && <Medidor rotulo={`Carboidratos de ${r.nome}`} valor={r.carboConsumido} limite={r.limiteCarbo} fino />}
          <p className="refeicao-macros">
            <span>
              <Icone nome="proteina" tamanho={18} /> <span className="so-leitor">Proteínas:</span> {fmt(r.proteinaConsumida)} g
            </span>
            <span>
              <Icone nome="gordura" tamanho={18} /> <span className="so-leitor">Gorduras:</span> {fmt(r.gorduraConsumida)} g
            </span>
          </p>
          <div id={idDetalhes} hidden={!aberta}>
            <ListaRegistros registros={r.registros} aoMudar={aoMudar} />
          </div>
        </>
      )}
    </li>
  )
}

export function Painel() {
  const conta = useContaAtiva()
  const [parametros, setParametros] = useSearchParams()
  const local = useLocation()
  const hoje = dataIso()
  const data = dataDoDiario(parametros.get('data'))
  const { dados: dia, erro, recarregar } = useDados(() => api.dia(data), [data])
  const avisosDoRegistro = (local.state as { avisos?: string[]; gravado?: boolean } | null) ?? null

  function atualizarRegistros() {
    void recarregar()
  }

  const mudarDia = (nova: string) => setParametros(nova === hoje ? {} : { data: nova })

  if (erro) return <Aviso tipo="erro">{erro}</Aviso>
  if (!dia || dia.data !== data) return <Carregando />

  return (
    <>
      <div className="cabecalho-pagina painel">
        <h1>{data === hoje ? 'Olá, ' + conta.nome.trim().split(/\s+/)[0] + '!' : 'Seu dia'}</h1>
        <SeletorDeDia data={data} aoMudar={mudarDia} />
      </div>

      {avisosDoRegistro?.gravado && (avisosDoRegistro.avisos?.length ?? 0) === 0 && (
        <Aviso tipo="ok">Refeição registrada.</Aviso>
      )}
      {avisosDoRegistro?.avisos?.map((texto) => (
        <Aviso key={texto} tipo="alerta" titulo="Refeição registrada">
          {texto}
        </Aviso>
      ))}

      <div className="grade-dia">
        <Energia dia={dia} />
        <section className="cartao nutrientes">
          <h2>Macronutrientes</h2>
          <Macros dia={dia} />
        </section>
      </div>
      <div className="grade-dia agenda">
        <div>
          <div className="cabecalho-pagina">
            <h2 id="titulo-refeicoes">Refeições</h2>
            <Link className="botao botao-pequeno" to={'/refeicao/nova?data=' + data}><Icone nome="mais" tamanho={18} /> Refeição</Link>
          </div>
          {dia.refeicoes.length === 0 && dia.outrosRegistros.length === 0 && (
            <div className="cartao vazio">
              <Icone nome="prato" tamanho={32} />
              <h3>Nenhuma refeição registrada</h3>
              <p>Adicione o que você comeu ou organize os horários em <Link to="/metas">Metas</Link>.</p>
            </div>
          )}
          {dia.refeicoes.length > 0 && (
            <section aria-labelledby="titulo-refeicoes">
              <ul className="refeicoes">
                {dia.refeicoes.map((r) => (
                  <LinhaRefeicao key={r.nome} r={r} data={data} aoMudar={atualizarRegistros} />
                ))}
              </ul>
            </section>
          )}

          {dia.outrosRegistros.length > 0 && (
            <section className="cartao" aria-labelledby="titulo-outros">
              <h2 id="titulo-outros" className="cartao-titulo">
                {dia.planoAlimentar ? 'Outros registros' : 'Registros'}
              </h2>
              <ListaRegistros registros={dia.outrosRegistros} aoMudar={atualizarRegistros} />
            </section>
          )}

        </div>
        <section>
          <div className="cabecalho-pagina">
            <h2>Treinos</h2>
            <Link className="botao botao-pequeno" to={'/treinos?data=' + data}><Icone nome="mais" tamanho={18} /> Treino</Link>
          </div>
          <div className="cartao atividade-dia">
            {dia.treinos.length === 0 ? (
              <div className="vazio">
                <Icone nome="treino" tamanho={32} />
                <h3>Nenhum treino registrado</h3>
                <p>Monte uma ficha ou registre uma atividade.</p>
              </div>
            ) : (
              <ul className="lista-simples">
                {dia.treinos.map(t => <li key={t.id}>
                  <strong>{t.execucao?.nome ?? t.atividade}</strong> · {t.minutos} min
                  <p className="texto-apoio">{horaDe(t.dataHora)} · {fmt(t.caloriasAtivas)} kcal ativas</p>
                </li>)}
              </ul>
            )}
            <Link className="botao-texto" to={'/treinos?diario=1&data=' + data}>Ver diário <Icone nome="chevron-dir" /></Link>
          </div>
        </section>
      </div>
      <Orientacao texto={dia.avisoOrientacao} />
    </>
  )
}
