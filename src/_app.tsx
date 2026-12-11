import { CenaOndas } from '@/shared/components/cena-ondas/cena-ondas'
import { ErrorBoundary } from '@/shared/components/error-boundary/error-boundary'
import { OfflineBanner } from '@/shared/components/offline-banner/offline-banner'
import { UpdatePrompt } from '@/shared/components/update-prompt/update-prompt'
import { CenaProvider } from '@/shared/contexts/cena/cena-provider'
import { SessionProvider } from '@/shared/contexts/session/session-context'
import Outlet from '@/shared/router/outlet'

// A cena das ondas fica fora do gate de sessão: assim ela não remonta quando o
// login dá lugar às rotas protegidas, e a troca de pose anima sem corte. O
// conteúdo fica numa camada acima dela. O `relative z-10` cria um contexto de
// empilhamento: overlays (diálogos, menus) precisam de portal para ficar acima.
export default function App() {
  return (
    <ErrorBoundary>
      <CenaProvider>
        <CenaOndas />
        <div className="relative z-10">
          <OfflineBanner />
          <SessionProvider>
            <Outlet />
          </SessionProvider>
        </div>
        <UpdatePrompt />
      </CenaProvider>
    </ErrorBoundary>
  )
}
