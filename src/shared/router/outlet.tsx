import { BrowserRouter, Routes } from 'react-router-dom'
import { environment } from '@/shared/config/environment/environment'
import { GlobalLoader } from '@/shared/components/global-loader/global-loader'
import { useSession } from '@/shared/hooks/use-session'
import { commonRoutes } from './common-routes'
import { protectedRoutes } from './protected-routes'
import { resolveRouterSwitchGate } from './resolve-router-switch-gate'

// `basename` do router: igual ao `base` do Vite, sem a barra final
// (`BrowserRouter` não aceita a barra no fim).
function stripTrailingSlash(url: string): string {
  return url.endsWith('/') ? url.slice(0, -1) : url
}

export default function Outlet() {
  const { status } = useSession()
  const gate = resolveRouterSwitchGate(status)

  return (
    <BrowserRouter basename={stripTrailingSlash(environment.baseUrl)}>
      {gate === 'loader' && <GlobalLoader />}
      {gate === 'common' && <Routes>{commonRoutes}</Routes>}
      {gate === 'protected' && <Routes>{protectedRoutes}</Routes>}
    </BrowserRouter>
  )
}
