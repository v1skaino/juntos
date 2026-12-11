import { Button } from '@/shared/components/ui/button'
import { useConvitePage } from './hook'

export function ConvitePage() {
  const { register, onSubmit, emailError, submitError, successMessage, isSubmitting } =
    useConvitePage()

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="text-xl font-semibold">Convite</h1>
          <p className="text-muted-foreground text-sm">
            A pessoa recebe um e-mail do Google avisando que ganhou acesso. Depois, ela entra no
            Junto$ e toca em &ldquo;Abrir planilha compartilhada comigo&rdquo;.
          </p>
        </div>

        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-2">
          <label htmlFor="invite-email" className="text-sm font-medium">
            E-mail da pessoa
          </label>
          <input
            id="invite-email"
            type="email"
            autoComplete="email"
            placeholder="pessoa@gmail.com"
            aria-invalid={emailError ? true : undefined}
            className="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 min-h-11 w-full rounded-md border px-3 text-sm focus-visible:ring-3 focus-visible:outline-none"
            {...register('email')}
          />
          {emailError && (
            <p role="alert" className="text-destructive text-sm">
              {emailError}
            </p>
          )}

          <Button type="submit" className="min-h-11 w-full" disabled={isSubmitting}>
            Convidar
          </Button>

          {submitError && (
            <p role="alert" className="text-destructive text-sm">
              {submitError}
            </p>
          )}

          {successMessage && <p className="text-sm">{successMessage}</p>}
        </form>
      </div>
    </main>
  )
}
