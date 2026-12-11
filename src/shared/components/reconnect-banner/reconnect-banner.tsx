import { Button } from '@/shared/components/ui/button'
import { SessionStatus } from '@/shared/contexts/session/types'
import { useSession } from '@/shared/hooks/use-session'

function ReconnectBanner() {
  const { status, reconnect } = useSession()

  if (status !== SessionStatus.Expired) return null

  return (
    <div
      role="status"
      className="bg-foreground text-background flex w-full flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm"
    >
      <p>Sua sessão expirou. Entre de novo para continuar.</p>
      <Button
        type="button"
        variant="secondary"
        className="min-h-11"
        onClick={() => void reconnect()}
      >
        Reconectar
      </Button>
    </div>
  )
}

export { ReconnectBanner }
