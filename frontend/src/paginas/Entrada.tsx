import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, mensagemDeErro, senhaMinima } from '../api'
import { Aviso } from '../componentes/Base'
import { useConta } from '../conta'

export function Entrar() {
  const { recarregar, sessaoEncerrada } = useConta()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setEnviando(true)
    setErro(null)
    try {
      await api.entrar(email, senha)
      await recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
      setEnviando(false)
    }
  }

  return (
    <section className="cartao">
      <h1>Entrar</h1>
      <p className="texto-apoio">Acesse sua rotina de alimentação e treinos.</p>
      {sessaoEncerrada && !erro && (
        <Aviso tipo="info">
          A sua sessão foi encerrada por falta de atividade ou porque você saiu em outro aparelho. Entre de novo para continuar.
        </Aviso>
      )}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <form onSubmit={enviar} className="formulario">
        <label className="campo">
          <span>E-mail</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="campo">
          <span>Senha</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        </label>
        <button className="botao botao-largo" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      <p>
        Ainda não tem conta? <Link to="/cadastro">Criar conta</Link>
      </p>
    </section>
  )
}

export function Cadastro() {
  const { recarregar } = useConta()
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [consenteSaude, setConsenteSaude] = useState(false)
  const [consenteIA, setConsenteIA] = useState(false)
  const [maiorDeIdade, setMaiorDeIdade] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!maiorDeIdade) {
      setErro('O TatuFit é só para maiores de 18 anos.')
      return
    }
    if (!consenteSaude) {
      setErro('Para criar a conta é preciso consentir com o tratamento dos seus dados de saúde.')
      return
    }
    setEnviando(true)
    setErro(null)
    try {
      await api.cadastrar({
        nome, email, senha, consentimentoDadosSaude: consenteSaude, consentimentoIA: consenteIA, maiorDeIdade,
      })
      await recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
      setEnviando(false)
    }
  }

  return (
    <section className="cartao">
      <h1>Criar conta</h1>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <form onSubmit={enviar} className="formulario">
        <label className="campo">
          <span>Nome</span>
          <input autoComplete="name" required maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label className="campo">
          <span>E-mail</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="campo">
          <span>Senha</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={senhaMinima}
            maxLength={128}
            aria-describedby="dica-senha"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
          <small id="dica-senha">Pelo menos {senhaMinima} caracteres. Uma frase com algumas palavras é fácil de lembrar.</small>
        </label>

        <label className="marcar">
          <input type="checkbox" checked={maiorDeIdade} onChange={(e) => setMaiorDeIdade(e.target.checked)} />
          <span>
            <strong>Tenho 18 anos ou mais.</strong> O TatuFit não é destinado a menores de idade. (obrigatório)
          </span>
        </label>

        <fieldset className="consentimento">
          <legend>Seus dados de saúde</legend>
          <p>
            O TatuFit usa as metas, os treinos, o peso usado nas estimativas, os horários e as refeições que você informa para montar a dieta, o painel, o
            histórico e o relatório. Esses dados não são usados para publicidade. Você pode baixar, corrigir ou excluir os seus dados quando quiser.
          </p>
          <p>
            Os dados ficam guardados no MongoDB Atlas, em São Paulo. O site é entregue pela Vercel e o servidor do TatuFit roda no Render. As duas
            empresas são dos Estados Unidos, e os dados passam pelos servidores delas, inclusive fora do Brasil, a cada uso.
          </p>
          <label className="marcar">
            <input type="checkbox" checked={consenteSaude} onChange={(e) => setConsenteSaude(e.target.checked)} />
            <span>
              <strong>
                Concordo com o tratamento dos meus dados de saúde para essas finalidades, inclusive com a passagem por servidores fora do Brasil.
              </strong>{' '}
              (obrigatório)
            </span>
          </label>
          <p>
            <Link to="/privacidade" target="_blank" rel="noopener">
              Ler a política de privacidade
            </Link>{' '}
            (abre em outra aba)
          </p>
        </fieldset>

        <p className="texto-apoio">
          Os vídeos de exercícios são opcionais. Só ao tocar em <strong>Ver vídeo</strong> você permite que o
          YouTube receba o identificador do vídeo, seu IP, informações do navegador e a origem do site, inclusive
          fora do Brasil. Você pode treinar usando apenas as ilustrações.
        </p>

        <fieldset className="consentimento">
          <legend>Uso de inteligência artificial</legend>
          <p>
            A GroqCloud recebe o texto e a foto que você enviar e, nas respostas, a estimativa atual. Para reconhecer refeições, recebe também
            nomes e porções do catálogo, incluindo os alimentos que você cadastrou. As fotos de refeições e rótulos exigem o plano premium. Para ler
            seu plano alimentar, pedimos uma confirmação adicional antes de enviar cada foto ou PDF.
            Você sempre pode preencher os dados manualmente.
          </p>
          <label className="marcar">
            <input type="checkbox" checked={consenteIA} onChange={(e) => setConsenteIA(e.target.checked)} />
            <span>Autorizo o envio desses dados à GroqCloud ao usar a IA. (opcional)</span>
          </label>
        </fieldset>

        <button className="botao botao-largo" disabled={enviando}>
          {enviando ? 'Criando…' : 'Criar conta'}
        </button>
      </form>
      <p>
        Já tem conta? <Link to="/entrar">Entrar</Link>
      </p>
    </section>
  )
}
