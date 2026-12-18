import { useState, type FormEvent } from 'react'
import { api, mensagemDeErro, senhaMinima } from '../api'
import { useConta, useContaAtiva } from '../conta'
import { Aviso } from './Base'

type Retorno = { tipo: 'ok' | 'erro'; texto: string } | null

// Correção dos dados de acesso (LGPD, art. 18, III). E-mail e senha pedem a senha atual.
export function DadosDeAcesso() {
  const conta = useContaAtiva()
  const { recarregar } = useConta()
  const [nome, setNome] = useState(conta.nome)
  const [email, setEmail] = useState(conta.email)
  const [senhaEmail, setSenhaEmail] = useState('')
  const [senhaAtual, setSenhaAtual] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [retorno, setRetorno] = useState<Retorno>(null)
  const [ocupado, setOcupado] = useState(false)

  async function salvar(evento: FormEvent, acao: () => Promise<unknown>, sucesso: string, limpar: () => void) {
    evento.preventDefault()
    setOcupado(true)
    setRetorno(null)
    try {
      await acao()
      limpar()
      await recarregar()
      setRetorno({ tipo: 'ok', texto: sucesso })
    } catch (e) {
      setRetorno({ tipo: 'erro', texto: mensagemDeErro(e) })
    } finally {
      setOcupado(false)
    }
  }

  return (
    <section className="cartao" aria-labelledby="titulo-acesso">
      <h2 id="titulo-acesso">Nome, e-mail e senha</h2>
      {retorno && <Aviso tipo={retorno.tipo}>{retorno.texto}</Aviso>}

      <form
        className="formulario-linha"
        onSubmit={(e) => void salvar(e, () => api.mudarNome(nome), 'Nome atualizado.', () => {})}
      >
        <label className="campo">
          <span>Nome</span>
          <input autoComplete="name" required minLength={2} maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <div className="acoes">
          <button className="botao botao-secundario" disabled={ocupado || nome.trim() === conta.nome}>
            Salvar nome
          </button>
        </div>
      </form>

      <form
        className="formulario-linha"
        onSubmit={(e) => void salvar(e, () => api.mudarEmail(email, senhaEmail), 'E-mail atualizado. Use o novo e-mail para entrar.', () => setSenhaEmail(''))}
      >
        <label className="campo">
          <span>E-mail</span>
          <input type="email" autoComplete="email" required maxLength={160} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="campo">
          <span>Senha atual</span>
          <input type="password" autoComplete="current-password" required value={senhaEmail} onChange={(e) => setSenhaEmail(e.target.value)} />
        </label>
        <div className="acoes">
          <button className="botao botao-secundario" disabled={ocupado || email.trim().toLowerCase() === conta.email}>
            Salvar e-mail
          </button>
        </div>
      </form>

      <form
        className="formulario-linha"
        onSubmit={(e) =>
          void salvar(e, () => api.mudarSenha(senhaAtual, novaSenha), 'Senha alterada. Os outros aparelhos saíram da conta.', () => {
            setSenhaAtual('')
            setNovaSenha('')
          })
        }
      >
        <label className="campo">
          <span>Senha atual</span>
          <input type="password" autoComplete="current-password" required value={senhaAtual} onChange={(e) => setSenhaAtual(e.target.value)} />
        </label>
        <label className="campo">
          <span>Nova senha</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={senhaMinima}
            maxLength={128}
            aria-describedby="dica-nova-senha"
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
          />
        </label>
        <div className="acoes">
          <button className="botao botao-secundario" disabled={ocupado}>
            Salvar senha
          </button>
        </div>
      </form>
      <p id="dica-nova-senha" className="texto-apoio">
        A nova senha precisa ter pelo menos {senhaMinima} caracteres. Ao trocá-la, os outros aparelhos saem da conta.
      </p>
    </section>
  )
}
