import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, mensagemDeErro } from '../api'
import { useConta } from '../conta'
import { Aviso } from './Base'

// Contas criadas antes da política de 18/12/2026 veem o que mudou e aceitam antes de continuar (LGPD, art. 8º, § 6º).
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
      <p>Antes de continuar, confira o que mudou:</p>
      <ul>
        <li>O TatuFit passou a ser só para maiores de 18 anos.</li>
        <li>
          A política informa onde os dados ficam: guardados no MongoDB Atlas, em São Paulo, e de passagem pela Vercel e
          pelo Render, empresas dos Estados Unidos, inclusive fora do Brasil.
        </li>
        <li>Na tela Conta, você pode baixar uma cópia dos seus dados e alterar nome, e-mail e senha.</li>
        <li>
          As sugestões da IA são apagadas quando você salva a refeição, e o contador de usos da IA, depois de 30 dias.
        </li>
        <li>Senhas novas precisam ter pelo menos 12 caracteres.</li>
        <li>"Sair" passou a encerrar o login em todos os aparelhos.</li>
      </ul>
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
