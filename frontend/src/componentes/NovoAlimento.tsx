import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, mensagemDeErro, type Alimento, type NovoAlimento as Envio, type PropostaAlimento } from '../api'
import { lerCodigoDeBarras } from '../codigoDeBarras'
import { useContaAtiva } from '../conta'
import { fmt, lerNumero, prepararFoto, rolarPara } from '../util'
import { ChatEstimativa, type RespostaChat } from './ChatEstimativa'
import { Aviso, Icone, Selo } from './Base'

type Modo = 'manual' | 'ia' | 'codigo'

export function NovoAlimento({
  nomeInicial = '',
  propostaInicial,
  aoPronto,
  aoCancelar,
}: {
  nomeInicial?: string
  propostaInicial?: PropostaAlimento
  aoPronto: (alimento: Alimento) => void
  aoCancelar: () => void
}) {
  const conta = useContaAtiva()
  // Proposta da IA abre direto no formulário preenchido; a do código de barras, na aba do código.
  const [modo, setModo] = useState<Modo>(propostaInicial && propostaInicial.origem !== 'IA' ? 'codigo' : 'manual')
  const [nome, setNome] = useState(nomeInicial)
  const [categoria, setCategoria] = useState('')
  const [carbo, setCarbo] = useState('')
  const [proteina, setProteina] = useState('')
  const [kcal, setKcal] = useState('')
  const [fibra, setFibra] = useState('')
  const [gordura, setGordura] = useState('')
  const [porcaoG, setPorcaoG] = useState('100')
  const [porcaoDescricao, setPorcaoDescricao] = useState('')
  const [origem, setOrigem] = useState<Envio['origem']>('Manual')
  const [codigo, setCodigo] = useState<string | null>(null)
  const [observacao, setObservacao] = useState<string | null>(null)
  const [preenchido, setPreenchido] = useState(false)

  const [estimativa, setEstimativa] = useState(propostaInicial?.origem === 'IA' ? propostaInicial : undefined)
  const [estimando, setEstimando] = useState(false)
  const [digitos, setDigitos] = useState('')
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const campoNome = useRef<HTMLInputElement>(null)
  const secao = useRef<HTMLElement>(null)

  const ia = conta.ia
  const iaDisponivel = ia.configurada && ia.consentida

  function preencher(p: PropostaAlimento) {
    setNome(p.nome)
    setCategoria(p.categoria)
    setCarbo(p.carboPor100g === null ? '' : String(p.carboPor100g))
    setProteina(p.proteinaPor100g === null ? '' : String(p.proteinaPor100g))
    setKcal(String(p.caloriasPor100g ?? ''))
    setFibra(String(p.fibraPor100g ?? ''))
    setGordura(p.gorduraPor100g === null ? '' : String(p.gorduraPor100g))
    setPorcaoG(String(p.porcaoPadraoG))
    setPorcaoDescricao(p.porcaoDescricao)
    setOrigem(p.origem === 'Base' ? 'Manual' : p.origem)
    setCodigo(p.codigoBarras)
    setObservacao(p.observacao)
    setPreenchido(true)
    setErro(null)
    window.setTimeout(() => campoNome.current?.focus(), 0)
  }

  // ao abrir, rola até o painel; espera o layout assentar, senão o navegador cancela a rolagem
  useEffect(() => {
    const espera = window.setTimeout(() => {
      rolarPara(secao.current)
      secao.current?.focus({ preventScroll: true })
    }, 60)
    return () => window.clearTimeout(espera)
  }, [])

  useEffect(() => {
    if (propostaInicial) preencher(propostaInicial)
  }, [])

  async function executar(rotulo: string, acao: () => Promise<void>) {
    setOcupado(rotulo)
    setErro(null)
    setAviso(null)
    try {
      await acao()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setOcupado(null)
    }
  }

  function resumo(p: PropostaAlimento): RespostaChat {
    return {
      titulo: p.nome + ' · por 100 g',
      linhas: [
        `${fmt(p.carboPor100g ?? 0)} g de carboidratos · ${fmt(p.proteinaPor100g ?? 0)} g de proteínas`,
        `${fmt(p.gorduraPor100g ?? 0)} g de gorduras · ${p.fibraPor100g == null ? 'fibras sem dados' : fmt(p.fibraPor100g) + ' g de fibras'}`,
        ...(p.caloriasPor100g == null ? [] : [fmt(p.caloriasPor100g) + ' kcal']),
        `Porção de ${fmt(p.porcaoPadraoG)} g · ${p.porcaoDescricao}`,
      ],
    }
  }

  async function estimar(texto: string, foto?: File) {
    setEstimando(true)
    try {
      const r = await api.estimarAlimento(texto, foto ? await prepararFoto(foto, 1600) : undefined, estimativa)
      setEstimativa(r.proposta)
      return resumo(r.proposta)
    } finally {
      setEstimando(false)
    }
  }

  async function consultarCodigo(numeros: string) {
    const r = await api.buscarCodigo(numeros)
    if (r.existente) {
      setAviso(`Este código já está cadastrado como “${r.existente.nome}”.`)
      aoPronto(r.existente)
    } else if (r.proposta) {
      preencher(r.proposta)
    }
  }

  const lerFotoDoCodigo = (arquivo: File | undefined) =>
    arquivo &&
    executar('Lendo o código…', async () => {
      const numeros = await lerCodigoDeBarras(arquivo)
      if (!numeros) {
        setErro('Não encontrei um código de barras nessa foto. Chegue mais perto, com boa luz, ou digite os números.')
        return
      }
      await consultarCodigo(numeros)
    })

  const buscarDigitos = (evento: FormEvent) => {
    evento.preventDefault()
    void executar('Buscando…', () => consultarCodigo(digitos.replace(/\D/g, '')))
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    const c = lerNumero(carbo)
    const p = lerNumero(proteina)
    if (kcal.trim() && lerNumero(kcal) === null) return setErro('Confira as calorias do alimento.')
    const fb = lerNumero(fibra)
    if (fibra.trim() && (fb === null || fb < 0 || fb > 100)) return setErro('Confira as fibras por 100 g.')
    const gd = lerNumero(gordura)
    const g = lerNumero(porcaoG)
    if (nome.trim().length < 2) return setErro('Dê um nome ao alimento.')
    if (c === null || p === null || gd === null)
      return setErro('Informe os carboidratos, as proteínas e as gorduras por 100 g (pode ser 0).')
    if (g === null || g <= 0) return setErro('Informe a porção de referência, em gramas.')

    await executar('Salvando…', async () => {
      aoPronto(
        await api.criarAlimento({
          nome: nome.trim(),
          categoria: categoria.trim() || null,
          carboPor100g: c,
          proteinaPor100g: p,
          gorduraPor100g: gd,
          fibraPor100g: fb,
          caloriasPor100g: lerNumero(kcal),
          porcaoPadraoG: g,
          porcaoDescricao: porcaoDescricao.trim() || null,
          origem,
          codigoBarras: codigo,
        }),
      )
    })
  }

  const mostrarFormulario = modo === 'manual' || (modo === 'codigo' && preenchido && origem !== 'IA')

  return (
    <section ref={secao} tabIndex={-1} className="cartao novo-alimento" aria-labelledby="titulo-novo-alimento">
      <div className="cartao-topo">
        <h2 id="titulo-novo-alimento">Criar alimento</h2>
        <button type="button" className="botao-texto" onClick={aoCancelar}>
          Cancelar
        </button>
      </div>

      <div className="abas" role="group" aria-label="Como criar">
        <button type="button" disabled={estimando || !!ocupado} aria-pressed={modo === 'manual'} onClick={() => setModo('manual')}>
          Manual
        </button>
        <button type="button" disabled={estimando || !!ocupado} aria-pressed={modo === 'ia'} onClick={() => setModo('ia')}>
          Chat com IA
        </button>
        <button type="button" disabled={estimando || !!ocupado} aria-pressed={modo === 'codigo'} onClick={() => setModo('codigo')}>
          Código de barras
        </button>
      </div>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {aviso && <Aviso tipo="ok">{aviso}</Aviso>}
      {ocupado && (
        <p className="carregando" role="status">
          {ocupado}
        </p>
      )}

      <div hidden={modo !== 'ia'}>
        {!iaDisponivel ? (
          <Aviso tipo="info" titulo={ia.configurada ? 'O uso da IA está desativado' : 'IA ainda não configurada'}>
            {ia.configurada && <Link to="/conta">Ative o consentimento na sua conta. </Link>}
            Você pode criar o alimento manualmente.
          </Aviso>
        ) : (
          <ChatEstimativa alimento ocupado={!!ocupado} aoEnviar={estimar}
            inicial={propostaInicial?.origem === 'IA' ? '' : nomeInicial}
            estimativaInicial={propostaInicial?.origem === 'IA' ? resumo(propostaInicial) : undefined}>
            {estimativa && (
              <div>
                <button type="button" className="botao" onClick={() => {
                  preencher(estimativa)
                  setModo('manual')
                }}>Revisar antes de salvar</button>
              </div>
            )}
          </ChatEstimativa>
        )}
      </div>

      {modo === 'codigo' && (
        <div className="formulario">
          <label className="botao botao-secundario botao-largo">
            <Icone nome="mais" tamanho={18} /> Fotografar o código de barras
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="so-leitor"
              disabled={!!ocupado}
              onChange={(e) => {
                void lerFotoDoCodigo(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
          <form onSubmit={buscarDigitos} className="formulario-linha">
            <label className="campo">
              <span>Ou digite os números</span>
              <input
                inputMode="numeric"
                autoComplete="off"
                placeholder="Ex.: 7891234567895"
                value={digitos}
                onChange={(e) => setDigitos(e.target.value.replace(/\D/g, '').slice(0, 14))}
              />
            </label>
            <button className="botao botao-secundario" disabled={!!ocupado || digitos.length < 8}>
              Buscar
            </button>
          </form>
          <p className="texto-apoio">
            A leitura é feita no seu aparelho. Para achar o produto, só os números do código são consultados no Open
            Food Facts, uma base aberta e colaborativa.
          </p>
        </div>
      )}

      {mostrarFormulario && (
        <form onSubmit={salvar} className="formulario">
          {preenchido && (
            <Aviso tipo="alerta" titulo={origem === 'IA' ? 'Valores estimados pela IA' : 'Confira os valores'}>
              {observacao ?? 'Confira os valores com o rótulo antes de salvar.'} Nada foi salvo ainda.
            </Aviso>
          )}
          <label className="campo">
            <span>Nome</span>
            <input ref={campoNome} required maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
          </label>
          <div className="formulario-linha">
            <label className="campo campo-curto">
              <span>Carboidratos (g por 100 g)</span>
              <input inputMode="decimal" required value={carbo} onChange={(e) => setCarbo(e.target.value)} />
            </label>
            <label className="campo campo-curto">
              <span>Proteínas (g por 100 g)</span>
              <input inputMode="decimal" required value={proteina} onChange={(e) => setProteina(e.target.value)} />
            </label>
            <label className="campo campo-curto">
              <span>Energia (kcal por 100 g)</span>
              <input inputMode="decimal" placeholder="Estimar" value={kcal} onChange={(e) => setKcal(e.target.value)} />
              <small>Em branco, estimamos pelos macronutrientes.</small>
            </label>
            <label className="campo campo-curto">
              <span>Gorduras (g por 100 g)</span>
              <input inputMode="decimal" required value={gordura} onChange={(e) => setGordura(e.target.value)} />
              </label>
              <label className="campo campo-curto">
                <span>Fibras (g por 100 g)</span>
                <input inputMode="decimal" placeholder="Opcional" value={fibra} onChange={(e) => setFibra(e.target.value)} />
                <small>Deixe em branco se não souber.</small>
            </label>
          </div>
          <div className="formulario-linha">
            <label className="campo campo-curto">
              <span>Porção (g)</span>
              <input inputMode="decimal" required value={porcaoG} onChange={(e) => setPorcaoG(e.target.value)} />
            </label>
            <label className="campo">
              <span>Medida da porção</span>
              <input
                maxLength={40}
                placeholder="Ex.: 1 fatia"
                value={porcaoDescricao}
                onChange={(e) => setPorcaoDescricao(e.target.value)}
              />
            </label>
          </div>
          <p className="texto-apoio">
            {fmt(lerNumero(porcaoG) ?? 0)} g de porção terão{' '}
            <strong>{fmt(((lerNumero(porcaoG) ?? 0) * (lerNumero(carbo) ?? 0)) / 100)} g</strong> de carboidratos.
            {codigo && ` Código de barras: ${codigo}.`}
          </p>
          <div className="acoes">
            <button className="botao" disabled={!!ocupado}>
              Salvar alimento
            </button>
            {origem !== 'Manual' && <Selo tipo="ia">{origem === 'IA' ? 'Estimado por IA' : 'Código de barras'}</Selo>}
          </div>
        </form>
      )}
    </section>
  )
}
