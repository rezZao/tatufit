import { Link } from 'react-router-dom'
import { Icone } from '../componentes/Base'
import { useConta, useContaAtiva } from '../conta'

const itens = [
  { para: '/historico', titulo: 'Histórico', ajuda: 'Seus dias e gráficos' },
  { para: '/metas', titulo: 'Metas da dieta', ajuda: 'Metas diárias e horários das refeições' },
  { para: '/relatorio', titulo: 'Relatório alimentar', ajuda: 'Para imprimir ou salvar em PDF' },
  { para: '/conta', titulo: 'Conta e plano', ajuda: 'Premium, IA, dados de acesso e seus dados' },
  { para: '/privacidade', titulo: 'Privacidade', ajuda: 'Como o TatuFit trata os seus dados' },
]

export function Mais() {
  const conta = useContaAtiva()
  const { sair } = useConta()

  return (
    <>
      <h1>Minha conta</h1>
      <p className="texto-apoio">{conta.nome}</p>
      <ul className="lista-menu">
        {itens.map((item) => (
          <li key={item.para}>
            <Link to={item.para}>
              <span>
                <strong>{item.titulo}</strong>
                <small>{item.ajuda}</small>
              </span>
              <Icone nome="chevron-dir" />
            </Link>
          </li>
        ))}
      </ul>
      <button className="botao botao-secundario botao-largo" onClick={() => void sair()} aria-describedby="ajuda-sair">
        Sair
      </button>
      <p id="ajuda-sair" className="texto-apoio">Encerra o login em todos os aparelhos.</p>
    </>
  )
}
