import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, mensagemDeErro } from '../api'
import { useConta } from '../conta'
import { Aviso } from './Base'

// Contas com uma versão anterior da política veem o que mudou e aceitam antes de continuar.
// A tela Conta continua aberta para quem preferir baixar os dados e excluir a conta.
export function TermosAtualizados() {
  const { recarregar, sair } = useConta()
  const [maior, setMaior] = useState(false)
  const [consente, setConsente] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!maior) return setErro('O TatuFit é só para maiores de 18 anos.')
    if (!consente) return setErro('Para continuar é preciso consentir com o tratamento dos seus dados de saúde.')
    setEnviando(true)
    setErro(null)
    try {
      await api.aceitarTermos(maior, consente)
      await recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
      setEnviando(false)
    }
  }

  return (
    <section className="cartao" aria-labelledby="titulo-termos">
      <h1 id="titulo-termos">Atualizamos a política de privacidade</h1>
      <p>
        Agora você pode assistir aos vídeos dos exercícios sem sair da ficha. Só ao tocar em <strong>Ver vídeo</strong>
        {' '}você permite que o YouTube receba o identificador do vídeo, seu IP, informações do navegador e a origem
        do site, inclusive fora do Brasil. Sua ficha, séries e cargas ficam no TatuFit.
      </p>
      <p>Os vídeos são opcionais. Aceitar a política não carrega o player. Você pode continuar usando as ilustrações.</p>
      <details>
        <summary>Mudanças da versão anterior, de 18 de dezembro de 2026</summary>
        <ul>
          <li>O TatuFit passou a ser só para maiores de 18 anos.</li>
          <li>
            A política informa onde os dados ficam: guardados no MongoDB Atlas, em São Paulo, e de passagem pela Vercel e
            pelo Render, empresas dos Estados Unidos, inclusive fora do Brasil.
          </li>
          <li>Na tela Conta, você pode baixar uma cópia dos seus dados e alterar nome, e-mail e senha.</li>
          <li>Senhas novas precisam ter pelo menos 12 caracteres.</li>
          <li>"Sair" passou a encerrar o login em todos os aparelhos.</li>
        </ul>
      </details>
      <p>
        <Link to="/privacidade">Ler a política de privacidade completa</Link>
      </p>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <form onSubmit={enviar} className="formulario">
        <label className="marcar">
          <input type="checkbox" checked={maior} onChange={(e) => setMaior(e.target.checked)} />
          <span>
            <strong>Tenho 18 anos ou mais.</strong>
          </span>
        </label>
        <label className="marcar">
          <input type="checkbox" checked={consente} onChange={(e) => setConsente(e.target.checked)} />
          <span>
            <strong>
              Concordo com o tratamento dos meus dados de saúde nos termos da política, inclusive com a passagem por
              servidores fora do Brasil.
            </strong>
          </span>
        </label>
        <div className="acoes">
          <button className="botao" disabled={enviando}>
            {enviando ? 'Salvando…' : 'Continuar'}
          </button>
          <button type="button" className="botao botao-secundario" onClick={() => void sair()}>
            Sair
          </button>
        </div>
      </form>
      <p className="texto-apoio">
        Se não concordar, você pode <Link to="/conta">baixar os seus dados e excluir a conta</Link>.
      </p>
    </section>
  )
}
