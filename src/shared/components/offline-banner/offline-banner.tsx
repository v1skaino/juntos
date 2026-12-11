import { useOnlineStatus } from '@/shared/hooks/use-online-status'

function OfflineBanner() {
  const isOnline = useOnlineStatus()

  if (isOnline) return null

  return (
    <div
      role="status"
      className="bg-destructive text-destructive-foreground flex min-h-11 w-full items-center justify-center px-4 py-2 text-center text-sm"
    >
      Sem internet. O Junto$ precisa de conexão para ler e salvar suas contas.
    </div>
  )
}

export { OfflineBanner }
