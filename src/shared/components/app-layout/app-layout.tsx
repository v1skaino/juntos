import { Outlet } from 'react-router-dom'
import { ReconnectBanner } from '@/shared/components/reconnect-banner/reconnect-banner'

// Moldura das rotas protegidas: aviso de reconectar no topo e o conteúdo da
// rota (fundo transparente, para a cena de ondas aparecer por baixo). A barra
// de navegação, a transição entre telas e o estado de carregamento das
// contas ficam só nas telas das contas (`ContasRoutes`, em
// `protected-routes.tsx`); `/planilha` e `/convite` não têm barra.
function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <ReconnectBanner />

      <div className="flex-1">
        <Outlet />
      </div>
    </div>
  )
}

export { AppLayout }
