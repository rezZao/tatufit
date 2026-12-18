import { Component, type ErrorInfo, type ReactNode } from 'react'

// Se uma tela quebrar, mostra um aviso com saída em vez de deixar a página em branco.
export class ProtecaoDeErro extends Component<{ children: ReactNode }, { erro: Error | null }> {
  state = { erro: null as Error | null }

  static getDerivedStateFromError(erro: Error) {
    return { erro }
  }

  componentDidCatch(erro: Error, info: ErrorInfo) {
    console.error('Erro ao montar a tela', erro, info.componentStack)
  }

  render() {
    if (!this.state.erro) return this.props.children
    return (
      <main style={{ maxWidth: '32rem', margin: '3rem auto', padding: '0 1rem' }}>
        <div className="cartao">
          <h1>Algo deu errado nesta tela</h1>
          <p>
            O TatuFit não conseguiu mostrar estas informações. Seus dados continuam guardados. Tente recarregar a
            página. Se o problema continuar, avise quem mantém o site e informe a mensagem abaixo.
          </p>
          <p className="aviso">{this.state.erro.message}</p>
          <button type="button" className="botao" onClick={() => location.assign('/')}>
            Recarregar
          </button>
        </div>
      </main>
    )
  }
}
