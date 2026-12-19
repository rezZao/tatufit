import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, mensagemDeErro } from '../api'
import { Aviso, Icone, Selo } from '../componentes/Base'
import { DadosDeAcesso } from '../componentes/DadosDeAcesso'
import { useConta, useContaAtiva } from '../conta'

export function ContaPagina() {
  const conta = useContaAtiva()
  const { recarregar } = useConta()
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [senha, setSenha] = useState('')
  const [erroExclusao, setErroExclusao] = useState<string | null>(null)
  const [baixando, setBaixando] = useState(false)
  const [erroDownload, setErroDownload] = useState<string | null>(null)
  const premium = conta.plano === 'Premium'

  async function executar(acao: () => Promise<unknown>) {
    setOcupado(true)
    setErro(null)
    try {
      await acao()
      await recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setOcupado(false)
    }
  }

  async function excluir(evento: FormEvent) {
    evento.preventDefault()
    if (!window.confirm('Excluir a conta apaga todos os seus dados e não pode ser desfeito. Continuar?')) return
    try {
      await api.excluirConta(senha)
      await recarregar()
    } catch (e) {
      setErroExclusao(mensagemDeErro(e))
    }
  }

  async function baixar() {
    setBaixando(true)
    setErroDownload(null)
    try {
      await api.baixarDados()
    } catch (e) {
      setErroDownload(mensagemDeErro(e))
    } finally {
      setBaixando(false)
    }
  }

  return (
    <>
      <h1>Conta</h1>
      {conta.termosPendentes && (
        <Aviso tipo="alerta">
          A política de privacidade mudou. <Link to="/">Confira e aceite</Link> para voltar a usar o TatuFit, ou baixe os seus
          dados e exclua a conta mais abaixo.
        </Aviso>
      )}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      <section className="cartao">
        <h2>{conta.nome}</h2>
        <p>{conta.email}</p>
        <p className="texto-apoio">
          A sessão é encerrada após {conta.minutosSessao} minutos sem atividade. Sair encerra o login em todos os aparelhos.
        </p>
        <p>
          <Link className="botao botao-secundario" to="/relatorio">
            Relatório alimentar
          </Link>
        </p>
      </section>

      <DadosDeAcesso />

      <section className="cartao" aria-labelledby="titulo-plano">
        <h2 id="titulo-plano">
          Plano {premium ? <Selo tipo="premium"><Icone nome="estrela" tamanho={14} /> Premium</Selo> : <Selo tipo="neutro">Gratuito</Selo>}
        </h2>
        <ul>
          <li>
            <strong>Sempre gratuitos:</strong> dieta do dia, registro manual, metas, histórico e
            relatório.
          </li>
          <li>
            <strong>Gratuito com limite diário:</strong> registro por descrição com IA
            {conta.ia.limiteDiario !== null && ` (${conta.ia.limiteDiario} usos por dia no seu plano)`}.
          </li>
          <li>
            <strong>Premium:</strong> registro por foto com IA e sem limite diário de usos da IA.
          </li>
        </ul>
        {conta.pagamentoSimulado && (
          <Aviso tipo="info">
            Versão acadêmica: o pagamento é simulado. Nenhum valor é cobrado e nenhum dado de cartão é pedido.
          </Aviso>
        )}
        {premium ? (
          <>
            <p>Sua assinatura está ativa. Ao cancelar, o registro por foto é desativado e os seus registros continuam guardados.</p>
            <button className="botao botao-secundario" disabled={ocupado} onClick={() => void executar(api.cancelarAssinatura)}>
              Cancelar assinatura
            </button>
          </>
        ) : (
          <button className="botao" disabled={ocupado} onClick={() => void executar(api.assinar)}>
            Assinar o premium
          </button>
        )}
      </section>

      <section className="cartao" aria-labelledby="titulo-ia">
        <h2 id="titulo-ia">Uso de inteligência artificial</h2>
        <p>
          A GroqCloud recebe o texto e a foto que você enviar e, nas respostas, a estimativa atual. Para reconhecer refeições, recebe também
          os nomes e as porções de referência do catálogo, inclusive dos alimentos que você cadastrou.
          O TatuFit não anexa o nome nem o e-mail da conta e não guarda as fotos. Você revisa as sugestões
          antes de salvar. A leitura de um plano alimentar pede confirmação a cada envio de foto ou PDF.
        </p>
        <label className="marcar marcar-destaque">
          <input
            type="checkbox"
            checked={conta.ia.consentida}
            disabled={ocupado}
            onChange={(e) => void executar(() => api.consentirIA(e.target.checked))}
          />
          <span>
            <strong>Autorizo o envio desses dados à GroqCloud ao usar a IA.</strong>
          </span>
        </label>
        <p className="texto-apoio">
          {conta.ia.consentida
            ? conta.ia.limiteDiario === null
              ? `Usos hoje: ${conta.ia.usosHoje}. Sem limite diário no TatuFit. A cota da GroqCloud é compartilhada.`
              : `Usos hoje: ${conta.ia.usosHoje} de ${conta.ia.limiteDiario}.`
            : 'Sem este consentimento, o registro com IA fica desativado e o registro manual segue disponível.'}{' '}
          {!conta.ia.configurada && (window.location.hostname === 'localhost'
            ? 'Para conectar a GroqCloud, abra Iniciar-TatuFit.cmd na pasta do TatuFit e cole a chave da Groq.'
            : 'A IA está indisponível neste servidor.')}
        </p>
      </section>

      <section className="cartao" aria-labelledby="titulo-dados">
        <h2 id="titulo-dados">Seus dados</h2>
        <p>
          Você consentiu com o tratamento dos seus dados de saúde em{' '}
          {new Date(conta.consentimentoEm).toLocaleDateString('pt-BR')}. Os dados de refeições, metas e treinos são usados para montar a sua dieta, o
          painel, o histórico e o relatório. Não usamos esses dados para publicidade.
        </p>
        <p>
          Eles ficam guardados no MongoDB Atlas, em São Paulo, e passam pela Vercel e pelo Render, empresas dos Estados Unidos,
          inclusive fora do Brasil. Veja a <Link to="/privacidade">política de privacidade</Link>.
        </p>
        <p>Baixe uma cópia completa dos seus dados num arquivo JSON, que outros programas conseguem ler.</p>
        {erroDownload && <Aviso tipo="erro">{erroDownload}</Aviso>}
        <p>
          <button className="botao botao-secundario" disabled={baixando} onClick={() => void baixar()}>
            {baixando ? 'Gerando o arquivo…' : 'Baixar meus dados'}
          </button>
        </p>
        <p>
          Para revogar esse consentimento, exclua a conta: todos os seus dados são apagados na hora e não podem ser
          recuperados.
        </p>
        {erroExclusao && <Aviso tipo="erro">{erroExclusao}</Aviso>}
        <form onSubmit={excluir} className="formulario-linha">
          <label className="campo">
            <span>Confirme a sua senha para excluir</span>
            <input type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
          </label>
          <div className="acoes">
            <button className="botao botao-perigo">Excluir conta e dados</button>
          </div>
        </form>
      </section>
    </>
  )
}
