import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { ProvedorConta } from './conta'
import { ProtecaoDeErro } from './componentes/ProtecaoDeErro'
import { iniciarTema } from './tema'
import './estilo.css'

iniciarTema()

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <BrowserRouter>
      <ProtecaoDeErro>
        <ProvedorConta>
          <App />
        </ProvedorConta>
      </ProtecaoDeErro>
    </BrowserRouter>
  </StrictMode>,
)
