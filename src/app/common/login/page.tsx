import { Button } from '@/shared/components/ui/button'
import { useLoginPage } from './hook'

export function LoginPage() {
  const { error, isSubmitting, handleSignIn } = useLoginPage()

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-4 text-center">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Junto$</h1>
        <p className="text-muted-foreground text-sm">
          Organize as contas compartilhadas com quem você confia.
        </p>
      </div>

      <div className="flex w-full max-w-xs flex-col gap-2">
        <Button
          type="button"
          className="min-h-11 w-full"
          disabled={isSubmitting}
          onClick={() => void handleSignIn()}
        >
          Entrar com Google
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
