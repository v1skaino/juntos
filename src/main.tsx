import '@fontsource-variable/figtree'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '@/_app'
import { authService } from '@/shared/service/auth/service'
import '@/index.css'

// Carrega o login do Google já na abertura do app: no iPhone o popup só abre
// se for pedido na mesma hora do toque em "Entrar", sem carregar nada antes.
authService.preload()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
