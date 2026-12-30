import '@fontsource/chakra-petch/latin-600.css'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import './estilos.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './App'
import { AvisoGuardado, Protector } from './componentes/Protector'
import { aplicarTema } from './tema'

aplicarTema()
createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <AvisoGuardado />
    <Protector>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Protector>
  </StrictMode>,
)
