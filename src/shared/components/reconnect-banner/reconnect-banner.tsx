import { useCallback, useState } from 'react'
import { Button } from '@/shared/components/ui/button'
import { loginErrorMessage } from '@/shared/contexts/session/login-error-message'
import { SessionStatus } from '@/shared/contexts/session/types'
import { useSession } from '@/shared/hooks/use-session'

function ReconnectBanner() {
  const { status, reconnect } = useSession()
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleReconnect = useCallback(async () => {
    setError(null)
    setIsSubmitting(true)

    try {
      await reconnect()
    } catch (err) {
      console.warn('Falha ao reconectar com o Google', err)
      setError(loginErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }, [reconnect])

  if (status !== SessionStatus.Expired) return null

  return (
    <div
      role="status"
      className="bg-foreground text-background flex w-full flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm"
    >
      <p>Sua sessão expirou. Entre de novo para continuar.</p>

      <div className="flex flex-col items-end gap-1">
        <Button
          type="button"
          variant="secondary"
          className="min-h-11"
          disabled={isSubmitting}
          onClick={() => void handleReconnect()}
        >
          Reconectar
        </Button>

        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  )
}

export { ReconnectBanner }
