import '@fontsource-variable/figtree'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '@/_app'
import { iniciarCapturaInstalacao } from '@/shared/service/pwa/instalacao-prompt'
import { authService } from '@/shared/service/auth/service'
import '@/index.css'

// Carrega o login do Google já na abertura do app: no iPhone o popup só abre
// se for pedido na mesma hora do toque em "Entrar", sem carregar nada antes.
authService.preload()

// O `beforeinstallprompt` do Chrome/Android dispara cedo e só uma vez: tem
// que estar escutando antes da tela de Ajustes (ou qualquer componente)
// montar, senão o evento se perde.
iniciarCapturaInstalacao()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
