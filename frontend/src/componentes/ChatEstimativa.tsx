import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { mensagemDeErro } from '../api'
import { useConta, useContaAtiva } from '../conta'
import { textoUsosDaIA, usosRestantesDaIA } from '../util'
import { Aviso, Icone } from './Base'
import './chat.css'

export interface RespostaChat {
  titulo: string
  linhas?: string[]
}

interface Turno extends RespostaChat {
  texto: string
  foto: boolean
}

export function ChatEstimativa({
  alimento = false, inicial = '', estimativaInicial, ocupado, aoEnviar, children, somenteConfirmar = false,
}: {
  alimento?: boolean
  inicial?: string
  estimativaInicial?: RespostaChat
  ocupado: boolean
  somenteConfirmar?: boolean
  aoEnviar: (texto: string, foto?: File) => Promise<RespostaChat>
  children?: ReactNode
}) {
  const { ia } = useContaAtiva()
  const { recarregar } = useConta()
  const [texto, setTexto] = useState(inicial)
  const [foto, setFoto] = useState<File>()
  const [previa, setPrevia] = useState('')
  const [erro, setErro] = useState('')
  const [turnos, setTurnos] = useState<Turno[]>(() =>
    estimativaInicial ? [{ ...estimativaInicial, texto: '', foto: false }] : [])
  const [enviando, setEnviando] = useState(false)
  const historico = useRef<HTMLDivElement>(null)
  const campoFoto = useRef<HTMLInputElement>(null)
  const bloqueado = ocupado || enviando
  const semCota = usosRestantesDaIA(ia) === 0
  const podeEnviar = !bloqueado && !semCota && (foto ? ia.fotoLiberada : texto.trim().length >= 2)

  useEffect(() => {
    if (!foto) return setPrevia('')
    const url = URL.createObjectURL(foto)
    setPrevia(url)
    return () => URL.revokeObjectURL(url)
  }, [foto])

  useEffect(() => {
    const lista = historico.current
    if (lista) lista.scrollTop = lista.scrollHeight
  }, [turnos, enviando])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!podeEnviar) return
    setEnviando(true)
    setErro('')
    try {
      const resposta = await aoEnviar(texto.trim(), foto)
      setTurnos(lista => [...lista, { ...resposta, texto: texto.trim(), foto: !!foto }])
      setTexto('')
      setFoto(undefined)
    } catch (e) {
      setErro(e instanceof DOMException ? 'Não consegui ler essa foto. Escolha outra imagem.' : mensagemDeErro(e))
    } finally {
      await recarregar()
      setEnviando(false)
    }
  }

  const exemplo = alimento ? 'Ex.: pão de queijo com recheio' : 'Ex.: arroz, feijão e um filé de frango'
  const correcao = alimento ? 'Ex.: é a versão sem açúcar' : 'Ex.: era peixe no lugar do frango'
  return (
    <div className="chat">
      <div ref={historico} className="chat-historico" role="log" aria-label="Conversa com a IA" tabIndex={0}>
        {!turnos.length && !enviando && (
          <div className="chat-inicio">
            <strong>{alimento ? 'Qual alimento você quer cadastrar?' : 'O que você comeu?'}</strong>
            <p>Descreva {alimento ? 'o alimento' : 'a refeição'}{ia.fotoLiberada && (alimento ? ' ou envie uma foto do rótulo' : ' ou envie uma foto')}.
              {' '}Você pode responder à estimativa para corrigir detalhes.</p>
          </div>
        )}
        {turnos.map((t, indice) => (
          <div className="chat-turno" key={indice}>
            {(t.foto || t.texto) && (
              <div className="chat-pessoa">
                <span className="so-leitor">Você</span>
                {t.foto && <span><Icone nome="camera" tamanho={18} /> Foto enviada</span>}
                {t.texto}
              </div>
            )}
            <div className="chat-ia">
              <strong>{t.titulo}</strong>
              {!!t.linhas?.length && <ol>{t.linhas.map((linha, i) => <li key={i}>{linha}</li>)}</ol>}
            </div>
          </div>
        ))}
        {enviando && !turnos.length && <div className="chat-ia" role="status">Analisando…</div>}
      </div>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <form className="chat-campo" hidden={somenteConfirmar} onSubmit={enviar}>
        {enviando && turnos.length > 0 && <div role="status">Atualizando estimativa…</div>}
        {foto && (
          <div className="chat-anexo">
            {previa && <img src={previa} alt="Prévia da foto" />}
            <button type="button" className="botao-texto" disabled={bloqueado} onClick={() => setFoto(undefined)}>
              <Icone nome="fechar" tamanho={16} /> Remover foto
            </button>
          </div>
        )}
        <textarea aria-label={turnos.length ? 'Responder à estimativa' : 'Mensagem para a IA'}
          placeholder={foto ? 'Acrescente detalhes, se quiser' : turnos.length ? correcao : exemplo}
          rows={2} maxLength={600} value={texto} disabled={bloqueado || semCota}
          onChange={e => setTexto(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }
          }} />
        <div className="chat-barra">
          {ia.fotoLiberada ? (
            <>
              <input hidden ref={campoFoto} type="file" accept="image/*" aria-label="Anexar foto"
                onChange={e => {
                  if (e.target.files?.[0]) setFoto(e.target.files[0])
                  e.target.value = ''
                }} />
              <button type="button" className="botao-texto" disabled={bloqueado || semCota}
                onClick={() => campoFoto.current?.click()}>
                <Icone nome="camera" /> {foto ? 'Trocar foto' : 'Foto'}
              </button>
            </>
          ) : <Link to="/conta" className="texto-apoio"><Icone nome="camera" tamanho={19} /> Foto · Premium</Link>}
          <button className="botao botao-pequeno" disabled={!podeEnviar}>
            {turnos.length ? 'Responder' : 'Enviar'} <Icone nome="enviar" tamanho={19} />
          </button>
        </div>
      </form>
      {!somenteConfirmar && <div className="chat-info texto-apoio">
        <span>{semCota ? 'Limite atingido. Você ainda pode revisar e registrar manualmente.' : textoUsosDaIA(ia)}</span>
        <details>
          <summary>O que é enviado?</summary>
          <p>A GroqCloud recebe a mensagem e a foto anexada. Ao responder, recebe também a estimativa atual.
            {!alimento && ' Para reconhecer a refeição, enviamos nomes e porções do catálogo, inclusive dos seus alimentos.'}
            {' '}O TatuFit não guarda a foto nem o texto da conversa. Cada análise concluída usa uma vez a cota.</p>
        </details>
      </div>}
      <fieldset className="chat-acoes" disabled={bloqueado}>{children}</fieldset>
    </div>
  )
}
