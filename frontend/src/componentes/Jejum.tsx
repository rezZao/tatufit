import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api, type Jejum } from '../api'
import { dataHoraLocal, duracao } from '../util'
import { Icone } from './Base'

interface ContextoJejum {
  jejum: Jejum | null
  recarregar: () => Promise<void>
  somLiberado: boolean
  testarSom: () => void
  notificacoes: NotificationPermission | 'indisponivel'
  pedirNotificacoes: () => Promise<void>
}

const Contexto = createContext<ContextoJejum | null>(null)

export function ProvedorJejum({ children }: { children: ReactNode }) {
  const [jejum, setJejum] = useState<Jejum | null>(null)
  const [somLiberado, setSomLiberado] = useState(false)
  const [notificacoes, setNotificacoes] = useState<NotificationPermission | 'indisponivel'>(() =>
    'Notification' in window ? Notification.permission : 'indisponivel',
  )
  const audio = useRef<AudioContext | null>(null)
  const alertouJejum = useRef(false)

  const recarregar = useCallback(async () => {
    try {
      setJejum(await api.jejum(dataHoraLocal()))
    } catch {
      // Sem conexão: mantém o último estado conhecido.
    }
  }, [])

  // Recarrega a cada minuto (o que também mantém a sessão ativa enquanto a página está aberta).
  useEffect(() => {
    void recarregar()
    const busca = window.setInterval(() => void recarregar(), 60_000)
    const aoVoltar = () => void recarregar()
    window.addEventListener('focus', aoVoltar)
    return () => {
      window.clearInterval(busca)
      window.removeEventListener('focus', aoVoltar)
    }
  }, [recarregar])

  // Navegadores só deixam tocar som depois de uma interação do usuário com a página.
  useEffect(() => {
    const liberar = () => {
      try {
        audio.current ??= new AudioContext()
        void audio.current.resume().then(() => setSomLiberado(true))
      } catch {
        setSomLiberado(false)
      }
    }
    window.addEventListener('pointerdown', liberar)
    window.addEventListener('keydown', liberar)
    return () => {
      window.removeEventListener('pointerdown', liberar)
      window.removeEventListener('keydown', liberar)
      void audio.current?.close()
      audio.current = null
    }
  }, [])

  const tocarSom = useCallback(() => {
    const ctx = audio.current
    if (!ctx || ctx.state !== 'running') return
    for (let i = 0; i < 3; i++) {
      const inicio = ctx.currentTime + i * 0.35
      const oscilador = ctx.createOscillator()
      const volume = ctx.createGain()
      oscilador.frequency.value = 880
      volume.gain.setValueAtTime(0.0001, inicio)
      volume.gain.exponentialRampToValueAtTime(0.35, inicio + 0.02)
      volume.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.25)
      oscilador.connect(volume).connect(ctx.destination)
      oscilador.start(inicio)
      oscilador.stop(inicio + 0.3)
    }
  }, [])

  // passou do tempo sem comer: avisa uma vez (som, notificação e faixa no topo); registrar uma refeição zera a contagem
  const jejumExcedido = jejum?.estado === 'Excedido'
  useEffect(() => {
    if (!jejumExcedido) {
      alertouJejum.current = false
      return
    }
    if (alertouJejum.current) return
    alertouJejum.current = true
    tocarSom()
    if (notificacoes === 'granted') {
      try {
        new Notification('Tempo máximo sem comer', { body: jejum?.aviso ?? '', tag: 'jejum' })
      } catch {
        // Alguns navegadores móveis não aceitam notificação criada pela página.
      }
    }
  }, [jejumExcedido, jejum?.aviso, tocarSom, notificacoes])

  useEffect(() => {
    document.title = jejumExcedido ? 'Tempo sem comer - DoceControle' : 'DoceControle'
    return () => {
      document.title = 'DoceControle'
    }
  }, [jejumExcedido])

  const pedirNotificacoes = useCallback(async () => {
    if (!('Notification' in window)) return
    setNotificacoes(await Notification.requestPermission())
  }, [])

  return (
    <Contexto.Provider
      value={{ jejum, recarregar, somLiberado, testarSom: tocarSom, notificacoes, pedirNotificacoes }}
    >
      {jejumExcedido && jejum && (
        <div className="faixa-jejum" role="alert">
          <Icone nome="alerta" />
          <span>
            <strong>Tempo máximo sem comer ultrapassado.</strong> {duracao(jejum.minutos)} desde a última refeição ou
            o início do plano. O máximo informado é {duracao(jejum.limiteMin ?? 0)}. {jejum.aviso}
          </span>
          <Link className="botao botao-pequeno" to="/refeicao/nova">
            Registrar refeição
          </Link>
        </div>
      )}
      {children}
    </Contexto.Provider>
  )
}

export function useJejum(): ContextoJejum {
  const contexto = useContext(Contexto)
  if (!contexto) throw new Error('useJejum precisa estar dentro de ProvedorJejum.')
  return contexto
}
