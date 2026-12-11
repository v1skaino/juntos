import { ErrorBoundary } from '@/shared/components/error-boundary/error-boundary'
import { OfflineBanner } from '@/shared/components/offline-banner/offline-banner'
import { UpdatePrompt } from '@/shared/components/update-prompt/update-prompt'
import { SessionProvider } from '@/shared/contexts/session/session-context'
import Outlet from '@/shared/router/outlet'

export default function App() {
  return (
    <ErrorBoundary>
      <OfflineBanner />
      <SessionProvider>
        <Outlet />
      </SessionProvider>
      <UpdatePrompt />
    </ErrorBoundary>
  )
}
