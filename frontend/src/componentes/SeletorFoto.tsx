import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Aviso, Icone } from './Base'
import { iniciarCamera, fotografar } from '../camera'

interface Props {
  desativado: boolean
  aoEscolher: (arquivo: File) => void
  aceitarPdf?: boolean
}

export function SeletorFoto({ desativado, aoEscolher, aceitarPdf = false }: Props) {
  const aparelho = useRef<HTMLInputElement>(null)
  const galeria = useRef<HTMLInputElement>(null)
  const [aberta, setAberta] = useState(false)

  function abrirCamera() {
    const campo = aparelho.current
    // Celulares podem abrir a câmera do sistema. No computador, capture costuma abrir o seletor de arquivos.
    if (campo && 'capture' in campo && window.matchMedia('(pointer: coarse)').matches) {
      campo.click()
    } else {
      setAberta(true)
    }
  }

  function selecionar(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.currentTarget.files?.[0]
    e.currentTarget.value = ''
    if (arquivo && !desativado) aoEscolher(arquivo)
  }

  return (
    <div className="seletor-foto" role="group" aria-label="Origem da imagem">
      <input hidden ref={aparelho} type="file" accept="image/*" capture="environment"
        disabled={desativado} onChange={selecionar} aria-label="Fotografar com o aparelho" />
      <input hidden ref={galeria} type="file" accept={aceitarPdf ? 'image/*,application/pdf' : 'image/*'}
        disabled={desativado} onChange={selecionar} aria-label={aceitarPdf ? 'Escolher imagem ou PDF' : 'Escolher foto da galeria'} />
      <button type="button" disabled={desativado} onClick={abrirCamera} aria-label="Tirar foto com a câmera">
        <Icone nome="camera" tamanho={20} /> Câmera
      </button>
      <button type="button" disabled={desativado} onClick={() => galeria.current?.click()}
        aria-label={aceitarPdf ? 'Escolher foto da galeria ou PDF' : 'Escolher foto da galeria'}>
        <Icone nome="galeria" tamanho={20} /> {aceitarPdf ? 'Galeria ou PDF' : 'Galeria'}
      </button>
      {aberta && !desativado && (
        <Camera aoFechar={() => setAberta(false)} aoEscolher={aoEscolher} />
      )}
    </div>
  )
}

function Camera({ aoEscolher, aoFechar }: Pick<Props, 'aoEscolher'> & { aoFechar: () => void }) {
  const modal = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [pronta, setPronta] = useState(false)
  const [erro, setErro] = useState('')
  const [capturando, setCapturando] = useState(false)

  useEffect(() => {
    const janela = modal.current!
    const previa = video.current!
    const controle = new AbortController()
    janela.showModal()
    const fechar = () => {
      controle.abort()
      janela.close()
    }
    const aoOcultar = () => { if (document.hidden) fechar() }
    window.addEventListener('pagehide', fechar)
    document.addEventListener('visibilitychange', aoOcultar)
    void iniciarCamera(previa, controle.signal).catch(e => {
      if (controle.signal.aborted) return
      setErro(e instanceof DOMException && e.name === 'NotAllowedError'
        ? 'O acesso à câmera foi bloqueado. Permita o uso no navegador ou escolha uma imagem da galeria.'
        : 'Não foi possível abrir a câmera. Verifique se ela está disponível ou escolha uma imagem da galeria.')
    })
    return () => {
      controle.abort()
      window.removeEventListener('pagehide', fechar)
      document.removeEventListener('visibilitychange', aoOcultar)
    }
  }, [])

  async function tirarFoto() {
    if (!video.current || capturando) return
    setCapturando(true)
    try {
      const foto = await fotografar(video.current)
      if (modal.current?.open) {
        modal.current.close()
        aoFechar()
        aoEscolher(foto)
      }
    } catch {
      setErro('Não foi possível capturar a foto. Feche a câmera e tente novamente.')
      setCapturando(false)
    }
  }

  return (
    <dialog className="camera-foto" ref={modal} aria-label="Tirar foto" onClose={aoFechar}>
      <div className="cartao-topo">
        <h2>Tirar foto</h2>
        <button type="button" className="botao-icone" aria-label="Fechar câmera" onClick={() => modal.current?.close()}>
          <Icone nome="fechar" />
        </button>
      </div>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {!pronta && !erro && <p role="status">Aguardando a câmera…</p>}
      <video ref={video} muted playsInline autoPlay hidden={!pronta || !!erro}
        aria-label="Imagem da câmera" onCanPlay={() => setPronta(true)} />
      <div className="acoes">
        {!erro && <button type="button" className="botao" onClick={tirarFoto} disabled={!pronta || capturando}>
          <Icone nome="camera" /> Tirar foto
        </button>}
        <button type="button" className="botao-texto" onClick={() => modal.current?.close()}>Cancelar</button>
      </div>
    </dialog>
  )
}
