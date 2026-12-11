import { Button } from '@/shared/components/ui/button'
import { useSession } from '@/shared/hooks/use-session'
import { useInicioPage } from './hook'

export function InicioPage() {
  const { user } = useSession()
  const { error, handleSignOut } = useInicioPage()

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
      <p className="text-lg">Olá, {user?.name}</p>

      <div className="flex w-full max-w-xs flex-col gap-2">
        <Button type="button" className="min-h-11 w-full" onClick={() => void handleSignOut()}>
          Sair
        </Button>

        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
      </div>
    </main>
  )
}
