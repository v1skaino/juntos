import { Navigate, Route } from 'react-router-dom'
import { InicioPage } from '@/app/protected/inicio/page'
import { AppLayout } from '@/shared/components/app-layout/app-layout'

// Rotas protegidas (sessão logada ou expirada), dentro do `AppLayout` (mostra
// o `ReconnectBanner` no topo). Por agora só a rota provisória `/`; tarefas
// futuras adicionam /planilha, /convite, /teste.
const protectedRoutes = (
  <Route element={<AppLayout />}>
    <Route path="/" element={<InicioPage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Route>
)

export { protectedRoutes }
