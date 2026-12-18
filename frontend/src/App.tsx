import { useEffect, useRef } from 'react'
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Carregando, Icone, Orientacao } from './componentes/Base'
import { AlternarTema } from './componentes/AlternarTema'
import { Marca } from './componentes/Marca'
import { useConta } from './conta'
import { Cadastro, Entrar } from './paginas/Entrada'
import { Painel } from './paginas/Painel'
import { Dieta } from './paginas/Dieta'
import { Refeicao } from './paginas/Refeicao'
import { Historico } from './paginas/Historico'
import { MetasPagina } from './paginas/Metas'
import { RelatorioPagina } from './paginas/Relatorio'
import { ContaPagina } from './paginas/Conta'
import { Treinos } from './paginas/Treinos'
import { Mais } from './paginas/Mais'
import { Privacidade } from './paginas/Privacidade'
import { TermosAtualizados } from './componentes/TermosAtualizados'

const menu = [
  { para: '/', rotulo: 'Hoje', icone: 'casa', alias: [] },
  { para: '/dieta', rotulo: 'Alimentação', icone: 'prato', alias: ['/refeicao'] },
  { para: '/treinos', rotulo: 'Treinos', icone: 'treino', alias: [] },
  { para: '/historico', rotulo: 'Histórico', icone: 'historico', alias: ['/relatorio'] },
  { para: '/metas', rotulo: 'Metas', icone: 'alvo', alias: [] },
] as const

type ItemMenu = typeof menu[number]

function ativo(item: ItemMenu, caminho: string) {
  if (item.para === '/') return caminho === '/'
  return [item.para, ...(item.alias ?? [])].some((p) => caminho === p || caminho.startsWith(p + '/'))
}

function AreaLogada() {
  const { conta } = useConta()
  const local = useLocation()
  const principal = useRef<HTMLElement>(null)

  // Ao trocar de tela, leva o foco ao conteúdo para quem navega por teclado ou leitor de tela.
  useEffect(() => {
    principal.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [local.pathname])

  if (!conta) return <Navigate to="/entrar" replace />

  return (
    <>
      <a className="pular" href="#conteudo">
        Pular para o conteúdo
      </a>
      <header className="topo">
        <div className="topo-linha">
          <Link to="/" className="marca">
            <Marca />
          </Link>
          <nav className="menu" aria-label="Principal">
            {menu.map((item) => (
              <Link key={item.para} to={item.para} aria-current={ativo(item, local.pathname) ? 'page' : undefined}>
                <Icone nome={item.icone} tamanho={21} />
                <span>{item.rotulo}</span>
              </Link>
            ))}
          </nav>
          <div className="topo-direita">
            <AlternarTema />
            <Link className="perfil" to="/mais" aria-label="Minha conta">
              <strong>{conta.nome.trim().slice(0,1).toUpperCase()}</strong>
              <span>{conta.nome}</span>
            </Link>
          </div>
        </div>
      </header>
      <main id="conteudo" className="conteudo" tabIndex={-1} ref={principal}>
        {conta.termosPendentes && local.pathname !== '/conta' ? <TermosAtualizados /> : <Outlet />}
      </main>
    </>
  )
}

function AreaAberta() {
  const { conta } = useConta()
  if (conta) return <Navigate to="/" replace />
  return (
    <main className="entrada">
      <div className="entrada-capa">
        <div className="marca"><Marca /></div>
        <p>Seu dia,<br /><em>no seu ritmo.</em></p>
      </div>
      <div className="entrada-form">
        <div className="tema-canto"><AlternarTema /></div>
        <Outlet />
        <Orientacao />
        <p className="texto-apoio">
          <Link to="/privacidade">Política de privacidade</Link>
        </p>
      </div>
    </main>
  )
}

// A política fica aberta a todos, com ou sem login.
function AreaPublica() {
  return (
    <main id="conteudo" className="conteudo conteudo-estreito">
      <Outlet />
    </main>
  )
}

export function App() {
  const { carregando } = useConta()
  if (carregando) {
    return (
      <main className="conteudo conteudo-estreito">
        <Carregando />
      </main>
    )
  }

  return (
    <Routes>
      <Route element={<AreaAberta />}>
        <Route path="/entrar" element={<Entrar />} />
        <Route path="/cadastro" element={<Cadastro />} />
      </Route>
      <Route element={<AreaPublica />}>
        <Route path="/privacidade" element={<Privacidade />} />
      </Route>
      <Route element={<AreaLogada />}>
        <Route path="/" element={<Painel />} />
        <Route path="/treinos" element={<Treinos />} />
        <Route path="/dieta" element={<Dieta />} />
        <Route path="/refeicao/nova" element={<Refeicao />} />
        <Route path="/refeicao/:id" element={<Refeicao />} />
        <Route path="/mais" element={<Mais />} />
        <Route path="/historico" element={<Historico />} />
        <Route path="/metas" element={<MetasPagina />} />
        <Route path="/relatorio" element={<RelatorioPagina />} />
        <Route path="/conta" element={<ContaPagina />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
