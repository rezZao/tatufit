import { useRef, useState, type FormEvent } from 'react'
import { api, mensagemDeErro, type Biblioteca, type Exercicio, type Ficha, type MovimentoPlanejado, type Serie, type Sessao } from '../api'
import { Aviso, Icone } from '../componentes/Base'
import { Movimento } from '../componentes/Movimento'
import { fmt } from '../util'
import './fichas.css'

const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const total = (lista: MovimentoPlanejado[]) => lista.reduce((soma, item) => soma + item.series, 0)
const carga = (kg: number | null) => kg == null ? '' : ' · ' + fmt(kg) + ' kg'

function Video({ ex }: { ex: Exercicio }) {
  return <a className="link-video" href={'https://www.youtube.com/watch?v=' + ex.video}
    target="_blank" rel="noopener noreferrer" aria-label={'Ver vídeo de ' + ex.nome + ' no YouTube em outra aba'}>
    <Icone nome="video" tamanho={20} /> Ver vídeo
  </a>
}

function Exemplo({ ex, grande = false }: { ex: Exercicio; grande?: boolean }) {
  const modal = useRef<HTMLDialogElement>(null)
  return <>
    <button type="button" className={'miniatura' + (grande ? ' grande' : '')}
      aria-label={'Ver movimento de ' + ex.nome} onClick={() => modal.current?.showModal()}>
      <Movimento codigo={ex.codigo} />
      {grande && <span><Icone nome="buscar" tamanho={18} /></span>}
    </button>
    <dialog className="demonstracao" ref={modal} aria-label={ex.nome}>
      <div className="linha-ficha">
        <div><span className="texto-apoio">{ex.grupo} · {ex.equipamento}</span><h2>{ex.nome}</h2></div>
        <button type="button" className="botao-icone" aria-label="Fechar" onClick={() => modal.current?.close()}><Icone nome="fechar" /></button>
      </div>
      <div className="dupla-poses">
        <Movimento codigo={ex.codigo} segunda={false} />
        <Icone nome="seta-dir" />
        <Movimento codigo={ex.codigo} />
      </div>
      <p className="texto-apoio">Ilustração do movimento. Confira a execução completa no vídeo.</p>
      <Video ex={ex} />
    </dialog>
  </>
}

interface EditorProps {
  catalogo: Exercicio[]
  ficha?: Ficha
  voltar: (salvou: boolean) => void
}

export function EditorFicha({ catalogo, ficha, voltar }: EditorProps) {
  const [nome, setNome] = useState(ficha?.plano.nome ?? '')
  const [itens, setItens] = useState(ficha?.plano.exercicios ?? [])
  const [busca, setBusca] = useState('')
  const [grupo, setGrupo] = useState('')
  const [erro, setErro] = useState('')
  const [gravando, setGravando] = useState(false)
  const lista = useRef<HTMLElement>(null)
  const opcoes = catalogo.filter(e => (!grupo || e.grupo === grupo) &&
    normalizar([e.nome, e.equipamento, e.grupo].join(' ')).includes(normalizar(busca)))

  function trocar(i: number, j: number) {
    const copia = [...itens]
    copia.splice(j, 0, ...copia.splice(i, 1))
    setItens(copia)
  }

  function ajustar(i: number, campo: 'series' | 'repeticoes' | 'cargaKg', valor: string) {
    const numero = valor === '' && campo === 'cargaKg' ? null : Number(valor)
    setItens(itens.map((m, pos) => pos === i ? { ...m, [campo]: numero } : m))
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!nome.trim() || !itens.length) return setErro('Dê um nome à ficha e adicione pelo menos um exercício.')
    setGravando(true)
    try {
      await api.gravarFicha({ nome, exercicios: itens }, ficha?.id)
      voltar(true)
    } catch (e) {
      setErro(mensagemDeErro(e))
      setGravando(false)
    }
  }

  return <div className="montagem">
    <section className="biblioteca">
      <div className="linha-ficha"><h2>Exercícios</h2><span className="texto-apoio">{opcoes.length} de {catalogo.length}</span></div>
      <div className="busca-exercicio"><Icone nome="buscar" />
        <input type="search" aria-label="Buscar exercício" placeholder="Nome, músculo ou equipamento" value={busca} onChange={e => setBusca(e.target.value)}/>
      </div>
      <div className="filtros-exercicio" role="group" aria-label="Grupo muscular">
        {['', ...new Set(catalogo.map(e => e.grupo))].map(g =>
          <button key={g} aria-pressed={g === grupo} onClick={() => setGrupo(g)}>{g || 'Todos'}</button>)}
      </div>
      <div className="vitrine">
        {opcoes.map(ex => {
          const adicionado = itens.some(m => m.codigo === ex.codigo)
          return <article key={ex.codigo} className="exercicio-card" data-selecionado={adicionado}>
            <Exemplo ex={ex} grande />
            <div className="descricao-ex">
              <small>{ex.grupo} · {ex.equipamento}</small>
              <h3>{ex.nome}</h3>
            </div>
            <div className="linha-ficha">
              <Video ex={ex} />
              <button className="adicionar-ex" aria-label={(adicionado ? 'Adicionado ' : 'Adicionar ') + ex.nome}
                disabled={adicionado} onClick={() => {
                  setErro('')
                  setItens([...itens, { codigo: ex.codigo, series: 3, repeticoes: 10, cargaKg: null }])
                }}><Icone nome={adicionado ? 'ok' : 'mais'} /></button>
            </div>
          </article>
        })}
      </div>
      {!opcoes.length && <div className="cartao"><p>Nenhum exercício encontrado.</p>
        <button className="botao-texto" onClick={() => {setBusca(''); setGrupo('')}}>Limpar filtros</button></div>}
    </section>
    <button className="atalho-ficha botao" onClick={() => lista.current?.scrollIntoView({ block: 'start' })}>
      Ver minha ficha ({itens.length}) <Icone nome="expandir" />
    </button>
    <section className="cartao composicao" ref={lista}>
      <form onSubmit={salvar}>
        <div className="linha-ficha"><h2>Minha ficha</h2><small role="status">{itens.length} {itens.length === 1 ? 'exercício' : 'exercícios'} · {total(itens)} {total(itens) === 1 ? 'série' : 'séries'}</small></div>
        <label className="campo"><span>Nome da ficha</span>
          <input required maxLength={60} placeholder="Ex. Treino A · Superiores" value={nome} onChange={e => setNome(e.target.value)} />
        </label>
        {!itens.length && <div className="vazio">
          <Icone nome="treino" tamanho={32} />
          <h3>Escolha seu primeiro exercício</h3>
          <p>Toque na ilustração para ver o movimento ou em + para adicioná-lo.</p>
        </div>}
        {itens.map((m,i) => {
          const ex = catalogo.find(e => e.codigo === m.codigo)!
          return <fieldset className="item-ficha" key={m.codigo} aria-label={ex.nome}>
            <div className="linha-ficha">
              <Exemplo ex={ex} />
              <strong>{i+1}. {ex.nome}</strong>
              <button type="button" className="botao-icone" disabled={!i} aria-label={'Subir ' + ex.nome} onClick={() => trocar(i,i-1)}><Icone nome="recolher" /></button>
              <button type="button" className="botao-icone" disabled={i===itens.length-1} aria-label={'Descer ' + ex.nome} onClick={() => trocar(i,i+1)}><Icone nome="expandir" /></button>
              <button type="button" className="botao-icone" aria-label={'Remover ' + ex.nome} onClick={() => setItens(itens.filter(x => x.codigo !== m.codigo))}><Icone nome="lixeira" tamanho={18} /></button>
            </div>
            <div className="valores-ex">
              <label>Séries<input required type="number" min="1" max="20" value={m.series || ''} onChange={e => ajustar(i,'series',e.target.value)} /></label>
              <label>Repetições<input required type="number" min="1" max="999" value={m.repeticoes || ''} onChange={e => ajustar(i,'repeticoes',e.target.value)} /></label>
              <label>Carga (kg)<input type="number" min="0" max="2000" step="any" placeholder="—" value={m.cargaKg ?? ''} onChange={e => ajustar(i,'cargaKg',e.target.value)} /></label>
            </div>
          </fieldset>
        })}
        {!!itens.length && <p className="texto-apoio">A carga é opcional. Ajuste as séries e repetições ao seu treino. A meta de calorias só muda ao registrar a atividade.</p>}
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <div className="linha-ficha">
          <button className="botao-texto" type="button" disabled={gravando} onClick={() => voltar(false)}>Cancelar</button>
          <button className="botao" disabled={gravando || !itens.length}>Salvar ficha</button>
        </div>
      </form>
    </section>
  </div>
}

type ListaProps = {
  biblioteca: Biblioteca
  editar: (id?: number) => void
  aoMudar: (iniciou: boolean) => void
  retomar: () => void
}

export function MinhasFichas({ biblioteca, editar, aoMudar, retomar }: ListaProps) {
  const { sessao, fichas, exercicios } = biblioteca
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  async function acao(f: Ficha, iniciar: boolean) {
    if (!iniciar && !window.confirm('Excluir a ficha “' + f.plano.nome + '”? Os treinos realizados serão mantidos.')) return
    setOcupado(true)
    try {
      if (iniciar) await api.iniciar(f.id)
      else await api.excluirFicha(f.id)
      aoMudar(iniciar)
    } catch (e) { setErro(mensagemDeErro(e)) }
    finally { setOcupado(false) }
  }
  return <>
    {erro && <Aviso tipo="erro">{erro}</Aviso>}
    {sessao && <div className="retomar linha-ficha">
      <div><small>Em andamento</small><h2>{sessao.plano.nome}</h2>
        {sessao.series.length} de {total(sessao.plano.exercicios)} séries concluídas</div>
      <button className="botao" onClick={retomar}><Icone nome="play" /> Retomar</button>
    </div>}
    {!fichas.length ? <section className="apresentacao-fichas">
      <div>
        <small>Musculação</small>
        <h2>Monte seu treino</h2>
        <p>Escolha os exercícios, organize as séries e registre a carga de cada movimento.</p>
        <button className="botao" onClick={() => editar()}><Icone nome="mais" /> Criar ficha</button>
      </div>
      <div className="amostra" aria-hidden="true">
        {['lateral','agachamento','supino'].map(c => <Movimento codigo={c} key={c} />)}
      </div>
    </section> : <>
      <div className="linha-ficha titulo-fichas"><h2>Minhas fichas</h2>
        <button className="botao botao-pequeno" onClick={() => editar()}><Icone nome="mais" /> Criar ficha</button>
      </div>
      <div className="colecao">
        {fichas.map(f => <article className="cartao ficha" key={f.id}>
          <div className="linha-ficha">
            <h2>{f.plano.nome}</h2>
            <button className="botao-icone" aria-label={'Editar ' + f.plano.nome} onClick={() => editar(f.id)}><Icone nome="lapis" /></button>
            <button className="botao-icone" disabled={ocupado} aria-label={'Excluir ' + f.plano.nome} onClick={() => void acao(f,false)}><Icone nome="lixeira" /></button>
          </div>
          <p className="texto-apoio">{f.plano.exercicios.length} {f.plano.exercicios.length === 1 ? 'exercício' : 'exercícios'} · {total(f.plano.exercicios)} {total(f.plano.exercicios) === 1 ? 'série' : 'séries'}</p>
          {f.plano.exercicios.map(m => {
            const ex = exercicios.find(e => e.codigo === m.codigo)!
            return <div className="linha-ficha resumo-ex" key={m.codigo}>
              <Exemplo ex={ex} /><div><strong>{ex.nome}</strong><small>{m.series} × {m.repeticoes} rep.{carga(m.cargaKg)}</small></div>
              <Video ex={ex} />
            </div>
          })}
          <button className="botao botao-largo" disabled={ocupado || !!sessao} onClick={() => void acao(f,true)}>
            <Icone nome="play" /> Iniciar treino
          </button>
        </article>)}
      </div>
    </>}
  </>
}

type ExecucaoProps = {
  sessao: Sessao
  catalogo: Exercicio[]
  atualizar: (sessao: Sessao) => void
  voltar: (descartar: boolean) => void
  concluir: () => void
}

export function EmTreino({sessao, catalogo, atualizar, voltar, concluir}: ExecucaoProps) {
  const { plano, series } = sessao
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const quantidade = total(plano.exercicios)
  async function alterar(feitas: Serie[] | null) {
    if (!feitas && !window.confirm('Descartar esta sessão e as séries já marcadas? A ficha será mantida.')) return
    setOcupado(true)
    try {
      if (feitas) atualizar(await api.registrarSeries(sessao, feitas))
      else { await api.descartarSessao(sessao); voltar(true) }
      setErro('')
    } catch (e) { setErro(mensagemDeErro(e)) }
    finally { setOcupado(false) }
  }

  return <>
    <section className="retomar">
      <small>Em andamento</small>
      <h2>{plano.nome}</h2>
      <p role="status">{series.length} de {quantidade} séries concluídas</p>
      <progress value={series.length} max={quantidade} aria-label="Progresso do treino" />
      <p>Ajuste os valores e marque cada série que terminar. As séries marcadas ficam salvas.</p>
      <div className="acoes">
        <button className="botao" disabled={ocupado || !series.length} onClick={concluir}>Finalizar treino</button>
        <button className="botao-texto" disabled={ocupado} onClick={() => voltar(false)}>Continuar depois</button>
      </div>
    </section>
    {erro && <Aviso tipo="erro">{erro}</Aviso>}
    {plano.exercicios.map(m => {
      const ex = catalogo.find(e => e.codigo === m.codigo)!
      return <section className="cartao" key={m.codigo}>
        <div className="linha-ficha resumo-ex">
          <Exemplo ex={ex} /><div><h2>{ex.nome}</h2><small>{ex.grupo} · {ex.equipamento}</small></div>
          <Video ex={ex} />
        </div>
        {Array.from({ length: m.series }, (_,i) => {
          const feita = series.find(s => s.codigo === m.codigo && s.numero === i+1)
          return <form key={i} className="serie" data-feita={!!feita} onSubmit={e => {
            e.preventDefault()
            const valores = new FormData(e.currentTarget)
            void alterar(feita ? series.filter(s => s !== feita) : [...series, {
              codigo: m.codigo, numero: i+1, repeticoes: Number(valores.get('reps')),
              cargaKg: valores.get('kg') === '' ? null : Number(valores.get('kg')),
            }])
          }}>
            <strong>{i+1}ª</strong>
            <label>Repetições<input type="number" name="reps" min="1" max="999" required disabled={!!feita} defaultValue={feita?.repeticoes ?? m.repeticoes} /></label>
            <label>Carga (kg)<input type="number" name="kg" min="0" max="2000" step="any" disabled={!!feita} defaultValue={feita ? feita.cargaKg ?? '' : m.cargaKg ?? ''} placeholder="—" /></label>
            <button className="botao-icone" aria-pressed={!!feita} disabled={ocupado} aria-label={(feita?'Desmarcar':'Concluir') + ' série ' + (i+1) + ' de ' + ex.nome}>
              <Icone nome="ok" tamanho={28}/>
            </button>
          </form>
        })}
      </section>
    })}
    <div className="linha-ficha">
      <button className="botao-texto" onClick={() => void alterar(null)} disabled={ocupado}>Descartar sessão</button>
      <button className="botao" disabled={ocupado || !series.length} onClick={concluir}>Finalizar treino</button>
    </div>
  </>
}
