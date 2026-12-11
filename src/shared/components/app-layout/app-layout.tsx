import { Outlet } from 'react-router-dom'
import { ReconnectBanner } from '@/shared/components/reconnect-banner/reconnect-banner'

// Layout das rotas protegidas. Cabeçalho/navegação entram numa etapa futura;
// por agora só o aviso de reconectar no topo.
function AppLayout() {
  return (
    <>
      <ReconnectBanner />
      <Outlet />
    </>
  )
}

export { AppLayout }
