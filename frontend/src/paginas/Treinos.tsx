import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, mensagemDeErro, type Atividades, type Treino } from '../api'
import { Aviso, Carregando, Icone, Orientacao } from '../componentes/Base'
import { Energia } from '../componentes/Energia'
import { dataDoDiario, dataHoraLocal, fmt, horaDe, lerNumero, paraApi, useDados } from '../util'
import { SeletorDeDia } from './Painel'

const ritmos: Record<string, string[]> = {
  Caminhada: ['3,5 km/h', '5 km/h', '6 km/h'],
  Corrida: ['6,5 km/h', '8 km/h', '11 km/h'],
  Ciclismo: ['Passeio abaixo de 16 km/h', '20 km/h', '24 km/h'],
  Musculação: ['Peso corporal', 'Séries com cargas variadas', 'Esforço vigoroso'],
}
const intensidades = ['Leve', 'Moderada', 'Intensa']

interface Props {
  data: string
  treino?: Treino
  atividades: Atividades
  aoSalvar: (data: string) => void
  cancelar: () => void
}

function Formulario({ data, treino, atividades, aoSalvar, cancelar }: Props) {
  const [quando, setQuando] = useState(treino?.dataHora.slice(0, 16) ?? data + 'T' + horaDe(dataHoraLocal()))
  const [atividade, setAtividade] = useState(treino ? Object.hasOwn(atividades, treino.atividade) ? treino.atividade : 'Outra' : 'Musculação')
  const [outra, setOutra] = useState(treino?.atividade ?? '')
  const [intensidade, setIntensidade] = useState(treino?.intensidade ?? 'Moderada')
  const [minutos, setMinutos] = useState(String(treino?.minutos ?? ''))
  const [peso, setPeso] = useState(String(treino?.pesoKg ?? ''))
  const [manual, setManual] = useState(treino ? treino.pesoKg === null : false)
  const [kcal, setKcal] = useState(treino?.pesoKg === null ? String(treino.caloriasAtivas) : '')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const informar = manual || atividade === 'Outra'
  const kg = lerNumero(peso)
  const valor = lerNumero(kcal)
  const ritmo = ritmos[atividade]?.[intensidades.indexOf(intensidade)]
  const estimativa = !informar && kg && kg > 0 && Number(minutos) > 0
    ? (atividades[atividade][intensidade] - 1) * kg * Number(minutos) / 60 : null

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    if (informar ? valor === null || valor < 0 : kg === null || kg <= 0)
      return setErro(informar ? 'Confira as calorias ativas.' : 'Informe o peso em kg para estimar.')
    setSalvando(true)
    setErro('')
    try {
      const salvo = await api.gravarTreino({
        dataHora: paraApi(quando), atividade: atividade === 'Outra' ? outra.trim() : atividade,
        intensidade, minutos: Number(minutos), pesoKg: informar ? null : kg, caloriasInformadas: informar ? valor : null,
      }, treino?.id)
      aoSalvar(salvo.dataHora.slice(0, 10))
    } catch (e) {
      setErro(mensagemDeErro(e))
      setSalvando(false)
    }
  }

  return (
    <form className="cartao formulario treino-form" onSubmit={salvar}>
      <h2>{treino ? 'Editar treino' : 'Novo treino'}</h2>
      <div className="formulario-linha">
        <label className="campo">
          <span>Atividade</span>
          <select value={atividade} onChange={e => setAtividade(e.target.value)}>
            {[...Object.keys(atividades), 'Outra'].map(a => <option key={a}>{a}</option>)}
          </select>
        </label>
        <label className="campo">
          <span>Intensidade</span>
          <select value={intensidade} onChange={e => setIntensidade(e.target.value)}>
            {intensidades.map(i => <option key={i}>{i}</option>)}
          </select>
          {!informar && <small>Referência aproximada · {ritmo}</small>}
        </label>
      </div>
      {atividade === 'Outra' && <label className="campo">
        <span>Nome da atividade</span>
        <input required maxLength={60} value={outra} onChange={e => setOutra(e.target.value)} />
      </label>}
      <div className="formulario-linha">
        <label className="campo">
          <span>Data e hora</span>
          <input required type="datetime-local" min="2000-01-01T00:00" max={dataHoraLocal()}
            value={quando} onChange={e => setQuando(e.target.value)} />
        </label>
        <label className="campo">
          <span>Duração (min)</span>
          <input required type="number" min="1" max="1440" value={minutos} onChange={e => setMinutos(e.target.value)} />
        </label>
      </div>
      <div className="formulario-linha">
        <label className="campo">
          <span>Calorias ativas</span>
          <select disabled={atividade === 'Outra'} value={informar ? 'manual' : 'estimar'} onChange={e => setManual(e.target.value === 'manual')}>
            <option value="estimar">Estimar pelo peso</option>
            <option value="manual">Informar o valor</option>
          </select>
        </label>
        {informar ? (
          <label className="campo">
            <span>Gasto ativo (kcal)</span>
            <input inputMode="decimal" required value={kcal} onChange={e => setKcal(e.target.value)} />
            <small>Use o valor ativo, sem incluir o repouso.</small>
          </label>
        ) : (
          <label className="campo">
            <span>Peso neste treino (kg)</span>
            <input inputMode="decimal" required value={peso} onChange={e => setPeso(e.target.value)} />
          </label>
        )}
      </div>
      {!informar && <p className="previsao" role="status">
        {estimativa !== null && <strong>{fmt(estimativa)} kcal ativas. </strong>}
        Estimativa para adultos com base no peso, no tempo e na atividade, descontando o repouso. O gasto real pode variar.
      </p>}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <div className="botoes">
        <button className="botao" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar treino'}</button>
        <button className="botao botao-secundario" type="button" disabled={salvando} onClick={cancelar}>Cancelar</button>
      </div>
    </form>
  )
}

export function Treinos() {
  const [params, navegar] = useSearchParams()
  const data = dataDoDiario(params.get('data'))
  const { dados: dia, erro, recarregar } = useDados(() => api.dia(data), [data])
  const catalogo = useDados(api.atividades, [])
  const [falha, setFalha] = useState('')
  const [retorno, setRetorno] = useState('')
  const treino = dia?.treinos.find(t => t.id === Number(params.get('editar')))
  const aberto = params.has('novo') || !!treino

  function mostrar(nova: string, aviso = '') {
    navegar({ data: nova })
    setRetorno(aviso)
    setFalha('')
    if (nova === data && aviso) void recarregar()
  }

  async function excluir(t: Treino) {
    if (!window.confirm('Excluir ' + t.atividade + ' e recalcular a meta do dia?')) return
    try {
      await api.excluirTreino(t.id)
      mostrar(data, 'Treino excluído.')
    } catch (e) {
      setFalha(mensagemDeErro(e))
    }
  }

  if (erro || catalogo.erro) return <Aviso tipo="erro">{erro ?? catalogo.erro}</Aviso>
  if (!dia || !catalogo.dados || dia.data !== data) return <Carregando />
  const minutos = dia.treinos.reduce((s,t) => s + t.minutos, 0)
  const gasto = dia.treinos.reduce((s,t) => s + t.caloriasAtivas, 0)

  return (
    <>
      <div className="cabecalho-pagina painel">
        <h1>Treinos</h1>
        {!aberto && <SeletorDeDia data={data} aoMudar={nova => mostrar(nova)} />}
      </div>
      {aberto ? (
        <Formulario data={data} treino={treino} atividades={catalogo.dados} cancelar={() => mostrar(data)}
          aoSalvar={nova => mostrar(nova, 'Treino salvo.')} />
      ) : (
        <>
          {falha && <Aviso tipo="erro">{falha}</Aviso>}
          {retorno && <Aviso tipo="ok">{retorno}</Aviso>}
          <div className="grade-dia">
            <Energia dia={dia} />
            <section className="cartao nutrientes">
              <h2><Icone nome="treino" /> Atividade do dia</h2>
              <p className="numero-medio">{minutos} min</p>
              <p>{fmt(gasto)} kcal ativas</p>
              {dia.planoAlimentar?.percentualTreino == null ?
                <p>Para ajustar a meta, escolha uma porcentagem em <Link to="/metas">Metas</Link>.</p> :
                <p className="texto-apoio">{dia.planoAlimentar.percentualTreino}% do gasto entra na meta. A proteína não muda.</p>}
            </section>
          </div>
          <div className="cabecalho-pagina">
            <h2>Atividades</h2>
            <button className="botao" onClick={() => navegar({ data, novo: '1' })}><Icone nome="mais" /> Novo treino</button>
          </div>
          {dia.treinos.length === 0 && <section className="cartao vazio">Nenhum treino registrado neste dia.</section>}
          {dia.treinos.map(t => (
            <article className="cartao treino-linha" key={t.id}>
              <Icone nome="treino" tamanho={28} />
              <div>
                <h3>{t.atividade} · {t.minutos} min</h3>
                <p className="texto-apoio">{horaDe(t.dataHora)} · {t.intensidade} · {fmt(t.caloriasAtivas)} kcal {t.pesoKg === null ? 'informadas' : 'estimadas'}</p>
              </div>
              <button className="botao-icone" aria-label={'Editar ' + t.atividade} onClick={() => navegar({ data, editar: String(t.id) })}><Icone nome="lapis" /></button>
              <button className="botao-icone" aria-label={'Excluir ' + t.atividade} onClick={() => void excluir(t)}><Icone nome="lixeira" /></button>
            </article>
          ))}
        </>
      )}
      <Orientacao />
    </>
  )
}
