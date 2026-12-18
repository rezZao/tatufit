import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, ErroApi, mensagemDeErro, type Alimento, type PropostaAlimento, type Sugestao } from '../api'
import { lerCodigoDeBarras } from '../codigoDeBarras'
import { Aviso, Carregando, Icone, Selo } from '../componentes/Base'
import { NovoAlimento } from '../componentes/NovoAlimento'
import { useConta, useContaAtiva } from '../conta'
import {
  dataHoraLocal,
  dataIso,
  fmt,
  gramas,
  textoFibras,
  lerNumero,
  nutriente,
  paraApi,
  prepararFoto,
  rolarPara,
  textoUsosDaIA,
  useDados,
  usosRestantesDaIA,
} from '../util'

interface ItemEdicao {
  chave: number
  alimento: Alimento | null
  descricao: string | null
  quantidade: string
  daIA: boolean
  /** Alimento novo estimado pela IA: só vira alimento seu quando a refeição é gravada. */
  proposta?: PropostaAlimento | null
}

type Modo = 'texto' | 'foto' | 'manual'

const semAcento = (texto: string) =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

let proximaChave = 1

// Enquanto a refeição não é gravada, o alimento estimado fica provisório (id negativo).
function alimentoProvisorio(p: PropostaAlimento, chave: number): Alimento {
  const carbo = p.carboPor100g ?? 0
  const proteina = p.proteinaPor100g ?? 0
  const gordura = p.gorduraPor100g ?? 0
  return {
    id: -chave,
    nome: p.nome,
    categoria: p.categoria,
    carboPor100g: carbo,
    proteinaPor100g: proteina,
    gorduraPor100g: gordura,
    fibraPor100g: p.fibraPor100g ?? null,
    porcaoPadraoG: p.porcaoPadraoG,
    porcaoDescricao: p.porcaoDescricao,
    origem: 'IA',
    codigoBarras: null,
    caloriasPor100g: p.caloriasPor100g ?? 4 * (carbo + proteina) + 9 * gordura,
    proprio: true,
  }
}

function BuscaAlimento({
  base,
  rotulo,
  aoEscolher,
  aoCriar,
  inicial = '',
}: {
  base: Alimento[]
  rotulo: string
  aoEscolher: (alimento: Alimento) => void
  aoCriar: (nome: string) => void
  inicial?: string
}) {
  const [termo, setTermo] = useState(inicial)
  const id = useId()
  const termos = semAcento(termo).split(' ').filter(Boolean)
  const resultados =
    termos.length === 0 ? [] : base.filter((a) => termos.every((t) => semAcento(a.nome).includes(t))).slice(0, 8)

  return (
    <div className="busca">
      <label className="campo" htmlFor={id}>
        <span>{rotulo}</span>
        <input
          id={id}
          type="search"
          autoComplete="off"
          placeholder="Ex.: arroz, banana, pão"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
        />
      </label>
      {termos.length > 0 && (
        <ul className="busca-resultados" aria-label="Alimentos encontrados">
          {resultados.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => {
                  aoEscolher(a)
                  setTermo('')
                }}
              >
                <strong>{a.nome}</strong>
                <span className="texto-apoio">
                  {fmt(nutriente(a.porcaoPadraoG, a.caloriasPor100g))} kcal · {a.porcaoDescricao} ({gramas(a.porcaoPadraoG)}) · {gramas(nutriente(a.porcaoPadraoG, a.carboPor100g))} de
                  carboidratos
                </span>
              </button>
            </li>
          ))}
          {resultados.length === 0 && (
            <li className="texto-apoio busca-vazia">Nenhum alimento com esse nome. Tente um nome mais simples ou crie o alimento.</li>
          )}
        </ul>
      )}
      <button type="button" className="botao-texto" onClick={() => aoCriar(termo.trim())}>
        <Icone nome="mais" tamanho={16} /> Não achou? Criar alimento
      </button>
    </div>
  )
}

export function Refeicao() {
  const { id } = useParams()
  const idEdicao = id ? Number(id) : null
  const [parametros] = useSearchParams()
  const navegar = useNavigate()
  const conta = useContaAtiva()
  const { recarregar: recarregarConta } = useConta()

  const dataInicial = parametros.get('data') ?? dataIso()
  const [quando, setQuando] = useState(dataInicial === dataIso() ? dataHoraLocal() : `${dataInicial}T12:00`)
  const [refeicao, setRefeicao] = useState(parametros.get('refeicao') ?? '')
  const [itens, setItens] = useState<ItemEdicao[]>([])
  const [sugestao, setSugestao] = useState<Sugestao | null>(null)
  const [modo, setModo] = useState<Modo>(conta.ia.configurada && conta.ia.consentida ? 'texto' : 'manual')
  const [criando, setCriando] = useState<{
    nome: string
    chave: number | null
    proposta?: PropostaAlimento
    pedido: number
  } | null>(null)
  const [extras, setExtras] = useState<Alimento[]>([])
  const abrirCriacao = (dados: { nome: string; chave: number | null; proposta?: PropostaAlimento }) =>
    setCriando({ ...dados, pedido: Date.now() })
  const [descricao, setDescricao] = useState('')
  const [analisando, setAnalisando] = useState(false)
  const [avisoIA, setAvisoIA] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [gravando, setGravando] = useState(false)
  const [carboOriginal, setCarboOriginal] = useState<{ refeicao: string; carbo: number } | null>(null)
  const [trocando, setTrocando] = useState<number | null>(null)
  const campoFoto = useRef<HTMLInputElement>(null)

  const dia = quando.slice(0, 10)
  const { dados: base, erro: erroBase } = useDados(() => api.alimentos('', 400), [])
  const { dados: doDia } = useDados(() => api.dia(dia), [dia])
  const { dados: registro, erro: erroRegistro } = useDados(
    () => (idEdicao ? api.refeicao(idEdicao) : Promise.resolve(null)),
    [idEdicao],
  )

  useEffect(() => {
    if (!registro || !base) return
    const porId = new Map(base.map((a) => [a.id, a]))
    setQuando(registro.dataHora.slice(0, 16))
    setRefeicao(registro.refeicao)
    setCarboOriginal({ refeicao: registro.refeicao, carbo: registro.totalCarbo })
    setItens(
      registro.itens.map((i) => ({
        chave: proximaChave++,
        alimento: porId.get(i.alimentoId) ?? null,
        descricao: i.nome,
        quantidade: String(i.quantidadeG),
        daIA: i.daIA,
      })),
    )
  }, [registro, base])

  const metas = doDia?.refeicoes ?? []
  const opcoes = useMemo(() => {
    const nomes = metas.map((m) => m.nome)
    if (refeicao && !nomes.includes(refeicao)) nomes.push(refeicao)
    return nomes
  }, [metas, refeicao])

  // Sem refeição escolhida, sugere a de horário mais próximo.
  useEffect(() => {
    if (refeicao || idEdicao || metas.length === 0) return
    const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
    const agora = minutos(quando.slice(11, 16))
    const maisProxima = [...metas].sort((a, b) => Math.abs(minutos(a.horario) - agora) - Math.abs(minutos(b.horario) - agora))[0]
    setRefeicao(maisProxima.nome)
  }, [metas, refeicao, idEdicao, quando])

  if (erroBase || erroRegistro) return <Aviso tipo="erro">{erroBase ?? erroRegistro}</Aviso>
  if (!base || (idEdicao && !registro)) return <Carregando />

  const catalogo = [...base, ...extras.filter((e) => !base.some((a) => a.id === e.id))]

  const totalCalorias = itens.reduce(
    (soma, i) => soma + (i.alimento ? nutriente(lerNumero(i.quantidade) ?? 0, i.alimento.caloriasPor100g) : 0), 0,
  )
  const totalCarbo = itens.reduce(
    (soma, i) => soma + (i.alimento ? nutriente(lerNumero(i.quantidade) ?? 0, i.alimento.carboPor100g) : 0),
    0,
  )
  const totalProteina = itens.reduce(
    (soma, i) => soma + (i.alimento ? nutriente(lerNumero(i.quantidade) ?? 0, i.alimento.proteinaPor100g) : 0),
    0,
  )
  const fibraIncompleta = itens.some(i => i.alimento && i.alimento.fibraPor100g == null)
  const totalFibra = itens.reduce(
    (soma, i) => soma + nutriente(lerNumero(i.quantidade) ?? 0, i.alimento?.fibraPor100g ?? 0), 0,
  )
  const totalGordura = itens.reduce(
    (soma, i) => soma + (i.alimento ? nutriente(lerNumero(i.quantidade) ?? 0, i.alimento.gorduraPor100g) : 0),
    0,
  )
  const meta = metas.find((m) => m.nome === refeicao)
  const jaConsumido = meta
    ? meta.carboConsumido - (carboOriginal && carboOriginal.refeicao === refeicao ? carboOriginal.carbo : 0)
    : 0
  const excesso = meta?.limiteCarbo != null ? jaConsumido + totalCarbo - meta.limiteCarbo : 0

  const mudarItem = (chave: number, mudanca: Partial<ItemEdicao>) =>
    setItens((lista) => lista.map((i) => (i.chave === chave ? { ...i, ...mudanca } : i)))

  const adicionar = (alimento: Alimento) =>
    setItens((lista) => [
      ...lista,
      { chave: proximaChave++, alimento, descricao: null, quantidade: String(alimento.porcaoPadraoG), daIA: false },
    ])

  // Alimento recém-criado (ou encontrado pelo código de barras): entra na busca e na refeição.
  function aoCriado(alimento: Alimento) {
    setExtras((lista) => (lista.some((a) => a.id === alimento.id) ? lista : [...lista, alimento]))
    const chave = criando?.chave ?? null
    if (chave !== null) {
      const atual = itens.find((i) => i.chave === chave)
      mudarItem(chave, { alimento, proposta: null, quantidade: atual?.quantidade || String(alimento.porcaoPadraoG) })
      setTrocando(null)
    } else {
      adicionar(alimento)
    }
    setCriando(null)
    // O painel some e a página encolhe: leva você de volta à lista, onde o alimento acabou de entrar.
    window.setTimeout(() => rolarPara(document.getElementById('titulo-itens'), 'center'), 80)
  }

  function ajustarPorcao(item: ItemEdicao, sentido: 1 | -1) {
    if (!item.alimento) return
    const atual = lerNumero(item.quantidade) ?? 0
    const nova = Math.max(0, atual + sentido * item.alimento.porcaoPadraoG)
    mudarItem(item.chave, { quantidade: String(Math.round(nova * 10) / 10) })
  }

  // Com uma sugestão pendente, uma nova descrição ou foto acrescenta itens à lista em vez de substituí-la.
  const acrescentando = sugestao !== null && itens.some((i) => i.daIA)

  function receberSugestao(nova: Sugestao, acrescentar: boolean) {
    setSugestao(nova)
    const novos: ItemEdicao[] = nova.itens.map((i) => {
      const chave = proximaChave++
      const alimento = i.alimento ?? (i.proposta ? alimentoProvisorio(i.proposta, chave) : null)
      return {
        chave,
        alimento,
        proposta: i.alimento ? null : i.proposta,
        descricao: i.descricao,
        quantidade: i.quantidadeG > 0 ? String(i.quantidadeG) : alimento ? String(alimento.porcaoPadraoG) : '',
        daIA: true,
      }
    })
    setItens((lista) => [...(acrescentar ? lista : lista.filter((i) => !i.daIA)), ...novos])
    setAvisoIA(
      nova.itens.length === 0
        ? 'Nenhum alimento foi identificado. Tente descrever de outro jeito ou escolha os alimentos manualmente.'
        : null,
    )
    if (nova.itens.length > 0) {
      setDescricao('')
      window.setTimeout(() => rolarPara(document.getElementById('titulo-itens'), 'center'), 80)
    }
    void recarregarConta()
  }

  function tratarErroIA(e: unknown) {
    setAvisoIA(mensagemDeErro(e))
    if (e instanceof ErroApi && (e.codigo === 'ia_indisponivel' || e.codigo === 'limite_diario')) setModo('manual')
  }

  async function analisarTexto(evento: FormEvent) {
    evento.preventDefault()
    if (analisando || descricao.trim().length < 2 || usosRestantes === 0) return
    setAnalisando(true)
    setAvisoIA(null)
    try {
      const acrescentar = acrescentando ? sugestao.id : null
      receberSugestao(await api.sugerirPorTexto(descricao, acrescentar), acrescentar !== null)
    } catch (e) {
      tratarErroIA(e)
    } finally {
      setAnalisando(false)
    }
  }

  async function analisarFoto(arquivo: File | undefined) {
    if (!arquivo) return
    setAnalisando(true)
    setAvisoIA(null)
    try {
      // 1) Código de barras, lido no próprio aparelho: se houver, o produto vem do número, sem gastar a IA.
      const codigo = await lerCodigoDeBarras(arquivo)
      if (codigo) {
        try {
          const r = await api.buscarCodigo(codigo)
          if (r.existente) {
            adicionar(r.existente)
            setAvisoIA(`Produto encontrado pelo código de barras: ${r.existente.nome}.`)
            return
          }
          if (r.proposta) {
            abrirCriacao({ nome: r.proposta.nome, chave: null, proposta: r.proposta })
            return
          }
        } catch (e) {
          const seguir = e instanceof ErroApi && (e.codigo === 'produto_nao_encontrado' || e.codigo === 'consulta_indisponivel')
          if (!seguir) throw e
        }
      }
      const acrescentar = acrescentando ? sugestao.id : null
      receberSugestao(await api.sugerirPorFoto(await prepararFoto(arquivo), acrescentar), acrescentar !== null)
    } catch (e) {
      tratarErroIA(e)
    } finally {
      setAnalisando(false)
      if (campoFoto.current) campoFoto.current.value = ''
    }
  }

  async function descartarSugestao() {
    if (!sugestao) return
    try {
      await api.descartarSugestao(sugestao.id)
    } catch {
      // Se não der para avisar o servidor agora, a sugestão é substituída na próxima análise.
    }
    setSugestao(null)
    setItens((lista) => lista.filter((i) => !i.daIA))
  }

  async function gravar(evento: FormEvent) {
    evento.preventDefault()
    if (!refeicao.trim()) return setErro('Escolha a refeição.')
    if (itens.length === 0) return setErro('Inclua pelo menos um alimento.')
    if (itens.some((i) => !i.alimento))
      return setErro('Há alimentos não reconhecidos. Escolha o alimento na base ou remova o item.')
    if (itens.some((i) => !((lerNumero(i.quantidade) ?? 0) > 0)))
      return setErro('Informe a quantidade de cada alimento, em gramas.')

    setGravando(true)
    setErro(null)
    let lista: ItemEdicao[]
    try {
      lista = await criarAlimentosNovos(itens)
    } catch (e) {
      setErro(mensagemDeErro(e))
      setGravando(false)
      return
    }
    const envio = {
      dataHora: paraApi(quando),
      refeicao: refeicao.trim(),
      itens: lista.map((i) => ({
        alimentoId: i.alimento!.id,
        quantidadeG: lerNumero(i.quantidade)!,
        daSugestao: i.daIA,
      })),
      sugestaoId: sugestao?.id ?? null,
    }
    try {
      const resultado = idEdicao ? await api.atualizarRefeicao(idEdicao, envio) : await api.criarRefeicao(envio)
      const destino = dia === dataIso() ? '/' : `/?data=${dia}`
      navegar(destino, { state: { gravado: true, avisos: resultado.avisos } })
    } catch (e) {
      setErro(mensagemDeErro(e))
      setGravando(false)
    }
  }

  // Os alimentos novos estimados pela IA viram alimentos seus só agora, ao gravar a refeição.
  async function criarAlimentosNovos(lista: ItemEdicao[]): Promise<ItemEdicao[]> {
    if (!lista.some((i) => i.proposta)) return lista
    const criados = new Map<string, Alimento>()
    const resultado: ItemEdicao[] = []
    for (const item of lista) {
      const p = item.proposta
      if (!p) {
        resultado.push(item)
        continue
      }
      const chave = semAcento(p.nome.trim())
      let alimento = criados.get(chave)
      if (!alimento) {
        try {
          alimento = await api.criarAlimento({
            nome: p.nome,
            categoria: p.categoria,
            carboPor100g: p.carboPor100g ?? 0,
            proteinaPor100g: p.proteinaPor100g ?? 0,
            fibraPor100g: p.fibraPor100g ?? null,
            gorduraPor100g: p.gorduraPor100g ?? 0,
            porcaoPadraoG: p.porcaoPadraoG,
            porcaoDescricao: p.porcaoDescricao,
            origem: 'IA',
            codigoBarras: null,
            caloriasPor100g: p.caloriasPor100g,
          })
        } catch (e) {
          // Já existe um alimento com esse nome (por exemplo, de uma tentativa anterior): usa o existente.
          if (!(e instanceof ErroApi && e.codigo === 'nome_em_uso')) throw e
          alimento = (await api.alimentos(p.nome, 20)).find((a) => semAcento(a.nome.trim()) === chave)
          if (!alimento) throw e
        }
        criados.set(chave, alimento)
      }
      resultado.push({ ...item, alimento, proposta: null })
    }
    const novos = [...criados.values()]
    setExtras((atuais) => [...atuais, ...novos.filter((n) => !atuais.some((a) => a.id === n.id))])
    setItens(resultado)
    return resultado
  }

  const usosRestantes = usosRestantesDaIA(conta.ia)
  const quantosNovos = itens.filter((i) => i.proposta).length

  return (
    <>
      <h1>{idEdicao ? 'Alterar refeição' : 'Registrar refeição'}</h1>

      <section className="cartao">
        <div className="formulario-linha">
          {opcoes.length > 0 ? (
            <label className="campo">
              <span>Refeição</span>
              <select value={refeicao} onChange={(e) => setRefeicao(e.target.value)}>
                {opcoes.map((nome) => (
                  <option key={nome}>{nome}</option>
                ))}
              </select>
            </label>
          ) : (
            <label className="campo">
              <span>Refeição</span>
              <input maxLength={40} placeholder="Ex.: Almoço" value={refeicao} onChange={(e) => setRefeicao(e.target.value)} />
            </label>
          )}
          <label className="campo">
            <span>Data e hora</span>
            <input type="datetime-local" required value={quando} onChange={(e) => setQuando(e.target.value)} />
          </label>
        </div>
      </section>

      {criando && (
        <NovoAlimento
          key={criando.pedido}
          nomeInicial={criando.nome}
          propostaInicial={criando.proposta}
          aoPronto={aoCriado}
          aoCancelar={() => setCriando(null)}
        />
      )}

      {!idEdicao && (
        <section className="cartao" aria-labelledby="titulo-como">
          <h2 id="titulo-como">Como você quer registrar?</h2>
          <div className="abas" role="group" aria-label="Forma de registro">
            <button type="button" aria-pressed={modo === 'texto'} onClick={() => setModo('texto')}>
              Descrever
            </button>
            <button type="button" aria-pressed={modo === 'foto'} onClick={() => setModo('foto')}>
              Foto <Selo tipo="premium">Premium</Selo>
            </button>
            <button type="button" aria-pressed={modo === 'manual'} onClick={() => setModo('manual')}>
              Escolher alimentos
            </button>
          </div>

          {avisoIA && <Aviso tipo="alerta">{avisoIA}</Aviso>}

          {modo !== 'manual' && !conta.ia.configurada && (
            <Aviso tipo="info" titulo="A IA ainda não foi configurada neste servidor">
              O registro por descrição e por foto precisa de um provedor de IA. O registro manual continua disponível.
            </Aviso>
          )}

          {modo !== 'manual' && conta.ia.configurada && !conta.ia.consentida && (
            <Aviso tipo="info" titulo="O registro com IA está desativado">
              Para usar, é preciso consentir com o envio do conteúdo da refeição à IA.{' '}
              <Link to="/conta">Ativar na sua conta</Link>. O registro manual continua disponível.
            </Aviso>
          )}

          {modo !== 'manual' && conta.ia.configurada && conta.ia.consentida && (
            <p className="texto-apoio">Para identificar a refeição, a GroqCloud recebe o que você enviar e os nomes e porções do catálogo, inclusive dos seus alimentos.</p>
          )}

          {modo === 'texto' && conta.ia.configurada && conta.ia.consentida && (
            <form onSubmit={analisarTexto} className="formulario">
              <label className="campo">
                <span>{acrescentando ? 'Faltou algum alimento?' : 'O que você comeu?'}</span>
                <textarea
                  rows={3}
                  maxLength={600}
                  placeholder={
                    acrescentando
                      ? 'Ex.: e um copo de suco de laranja'
                      : 'Ex.: 2 fatias de pão integral, 1 ovo cozido e café com leite'
                  }
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  onKeyDown={(e) => {
                    // Enter envia; Shift + Enter quebra a linha.
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault()
                      e.currentTarget.form?.requestSubmit()
                    }
                  }}
                />
              </label>
              <div className="acoes">
                <button className="botao" disabled={analisando || descricao.trim().length < 2 || usosRestantes === 0}>
                  {analisando ? 'Identificando…' : acrescentando ? 'Acrescentar à lista' : 'Identificar alimentos'}
                </button>
                <span className="texto-apoio">
                  {textoUsosDaIA(conta.ia)}
                </span>
              </div>
            </form>
          )}

          {modo === 'foto' && conta.ia.configurada && conta.ia.consentida && (
            <>
              {!conta.ia.fotoLiberada ? (
                <Aviso tipo="info" titulo="O registro por foto faz parte do plano premium">
                  O registro por texto e o manual continuam gratuitos. <Link to="/conta">Conhecer o premium</Link>
                </Aviso>
              ) : (
                <div className="formulario">
                  <label className="campo">
                    <span>Foto da refeição</span>
                    <input
                      ref={campoFoto}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      disabled={analisando || usosRestantes === 0}
                      onChange={(e) => void analisarFoto(e.target.files?.[0])}
                    />
                  </label>
                  <p className="texto-apoio">
                    {analisando
                      ? 'Identificando os alimentos…'
                      : 'Se a foto tiver um código de barras, ele é lido no seu aparelho e o produto é buscado pelo número. Senão, a IA identifica os alimentos. A foto é enviada sem dados de localização e não fica guardada.'}{' '}
                    {textoUsosDaIA(conta.ia)}
                  </p>
                </div>
              )}
            </>
          )}

          {modo === 'manual' && (
            <BuscaAlimento
              base={catalogo}
              rotulo="Buscar alimento"
              aoEscolher={adicionar}
              aoCriar={(nome) => abrirCriacao({ nome, chave: null })}
            />
          )}
        </section>
      )}

      <form onSubmit={gravar}>
        <section className="cartao" aria-labelledby="titulo-itens">
          <h2 id="titulo-itens">Alimentos desta refeição</h2>

          {sugestao && itens.some((i) => i.daIA) && (
            <div className="faixa-ia">
              <p>
                <Selo tipo="ia">Estimativa da IA</Selo> Confira cada alimento e cada quantidade. Nada foi gravado ainda.
                {quantosNovos > 0 &&
                  (quantosNovos === 1
                    ? ' 1 alimento novo entra nos seus alimentos ao gravar.'
                    : ` ${quantosNovos} alimentos novos entram nos seus alimentos ao gravar.`)}
              </p>
              <button type="button" className="botao-texto" onClick={() => void descartarSugestao()}>
                Descartar sugestão
              </button>
            </div>
          )}

          {itens.length === 0 ? (
            <p className="texto-apoio">Nenhum alimento ainda.</p>
          ) : (
            <ul className="lista-itens">
              {itens.map((item) => (
                <li key={item.chave} className={item.alimento ? '' : 'item-pendente'}>
                  {item.alimento ? (
                    <>
                      <div className="item-topo">
                        <span>
                          <strong>{item.alimento.nome}</strong>{' '}
                          {item.proposta ? <Selo tipo="ia">Novo · estimado pela IA</Selo> : item.daIA && <Selo tipo="ia">IA</Selo>}
                          <br />
                          <span className="texto-apoio">
                            {item.alimento.porcaoDescricao} = {gramas(item.alimento.porcaoPadraoG)}
                          </span>
                        </span>
                        <button
                          type="button"
                          className="botao-icone"
                          onClick={() => setItens((l) => l.filter((i) => i.chave !== item.chave))}
                          aria-label={`Remover ${item.alimento.nome}`}
                        >
                          <Icone nome="lixeira" />
                        </button>
                      </div>
                      <div className="item-quantidade">
                        <button type="button" className="botao botao-secundario botao-pequeno" onClick={() => ajustarPorcao(item, -1)}>
                          − porção
                        </button>
                        <label className="campo campo-curto">
                          <span className="so-leitor">Quantidade de {item.alimento.nome}, em gramas</span>
                          <input
                            inputMode="decimal"
                            value={item.quantidade}
                            onChange={(e) => mudarItem(item.chave, { quantidade: e.target.value.replace(/[^\d.,]/g, '') })}
                          />
                        </label>
                        <span aria-hidden="true">g</span>
                        <button type="button" className="botao botao-secundario botao-pequeno" onClick={() => ajustarPorcao(item, 1)}>
                          + porção
                        </button>
                        <span className="item-carbo">
                          {gramas(nutriente(lerNumero(item.quantidade) ?? 0, item.alimento.carboPor100g))} carbo
                        </span>
                      </div>
                      {item.proposta && (
                        <div className="item-estimado">
                          <p className="texto-apoio">
                            Não está no catálogo. Valores típicos por 100 g: {gramas(item.alimento.carboPor100g)} de carboidratos ·{' '}
                            {gramas(item.alimento.proteinaPor100g)} de proteínas · {gramas(item.alimento.gorduraPor100g)} de gorduras · {' '}
                            {item.alimento.fibraPor100g == null ? 'fibras sem dados' : gramas(item.alimento.fibraPor100g) + ' de fibras'}.
                            Ao gravar, ele entra nos seus alimentos.
                          </p>
                          <div className="item-estimado-acoes">
                            <button
                              type="button"
                              className="botao-texto"
                              onClick={() => abrirCriacao({ nome: item.proposta!.nome, chave: item.chave, proposta: item.proposta! })}
                            >
                              Conferir valores
                            </button>
                            <button
                              type="button"
                              className="botao-texto"
                              aria-expanded={trocando === item.chave}
                              onClick={() => setTrocando((atual) => (atual === item.chave ? null : item.chave))}
                            >
                              Escolher da base
                            </button>
                          </div>
                          {trocando === item.chave && (
                            <BuscaAlimento
                              base={catalogo}
                              rotulo="Escolha o alimento na base"
                              inicial={item.descricao ?? ''}
                              aoCriar={(nome) =>
                                abrirCriacao({ nome: nome || item.proposta!.nome, chave: item.chave, proposta: item.proposta! })
                              }
                              aoEscolher={(alimento) => {
                                mudarItem(item.chave, { alimento, proposta: null })
                                setTrocando(null)
                              }}
                            />
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="item-topo">
                        <span>
                          <Selo tipo="alerta">
                            <Icone nome="alerta" tamanho={14} /> Não reconhecido
                          </Selo>{' '}
                          <strong>{item.descricao}</strong>
                        </span>
                        <button
                          type="button"
                          className="botao-icone"
                          onClick={() => setItens((l) => l.filter((i) => i.chave !== item.chave))}
                          aria-label={`Remover ${item.descricao}`}
                        >
                          <Icone nome="lixeira" />
                        </button>
                      </div>
                      <BuscaAlimento
                        base={catalogo}
                        rotulo="Escolha o alimento na base"
                        inicial={item.descricao ?? ''}
                        aoCriar={(nome) => abrirCriacao({ nome: nome || item.descricao || '', chave: item.chave })}
                        aoEscolher={(alimento) =>
                          mudarItem(item.chave, {
                            alimento,
                            quantidade: item.quantidade || String(alimento.porcaoPadraoG),
                          })
                        }
                      />
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}

          {(idEdicao || modo !== 'manual') && (
            <details className="adicionar-mais">
              <summary>Adicionar outro alimento</summary>
              <BuscaAlimento
                base={catalogo}
                rotulo="Buscar alimento"
                aoEscolher={adicionar}
                aoCriar={(nome) => abrirCriacao({ nome, chave: null })}
              />
            </details>
          )}
        </section>

        <section className="cartao cartao-destaque" aria-live="polite">
          <p className="numero-medio">
            {fmt(totalCalorias)} kcal <span>· {gramas(totalCarbo)} de carboidratos · {gramas(totalProteina)} de proteínas · {gramas(totalGordura)} de gorduras · {' '}
              {textoFibras(totalFibra, fibraIncompleta)}</span>
          </p>
          {meta?.limiteCarbo != null && (
            <p>
              Com este registro, {meta.nome} fica com {fmt(jaConsumido + totalCarbo)} g de {fmt(meta.limiteCarbo)} g.
            </p>
          )}
          {meta && excesso > 0.05 && (
            <Aviso tipo="alerta" titulo={`Passa do limite desta refeição em ${fmt(excesso)} g`}>
              Você pode gravar mesmo assim: o registro mostra o que foi comido.
            </Aviso>
          )}
          {erro && <Aviso tipo="erro">{erro}</Aviso>}
          <div className="acoes">
            <button className="botao botao-largo" disabled={gravando || itens.length === 0}>
              {gravando ? 'Gravando…' : sugestao ? 'Confirmar e gravar' : idEdicao ? 'Salvar alterações' : 'Gravar refeição'}
            </button>
            <Link className="botao botao-secundario" to="/">
              Cancelar
            </Link>
          </div>
        </section>
      </form>
    </>
  )
}
