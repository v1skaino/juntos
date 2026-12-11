import type { CSSProperties } from 'react'
import { Logo } from '@/shared/components/brand/logo'
import { Button } from '@/shared/components/ui/button'
import { useCena } from '@/shared/hooks/use-cena'
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion'
import { useLoginPage } from './hook'

// Atrasos da abertura (ver protótipo `docs/prototipos/login.html`, opção "Maré
// subindo"): o logo e a frase aparecem aos ~1 s, o botão aos ~1,25 s — depois
// que as ondas sobem da base (animação da própria `CenaOndas`).
const ATRASO_LOGO_MS = 1000
const ATRASO_BOTAO_MS = 1250

function estiloAparece(atrasoMs: number, animar: boolean): CSSProperties {
  if (!animar) {
    return {}
  }

  return {
    animationName: 'aparece',
    animationDuration: '0.7s',
    animationTimingFunction: 'ease-out',
    animationDelay: `${atrasoMs}ms`,
    animationFillMode: 'both',
  }
}

export function LoginPage() {
  useCena('login')
  const reduzirMovimento = useReducedMotion()
  const animar = !reduzirMovimento
  const { error, isSigningIn, handleSignIn } = useLoginPage()

  return (
    <main className="flex min-h-screen flex-col px-6 pt-36 pb-7">
      <div className="flex flex-col gap-3" style={estiloAparece(ATRASO_LOGO_MS, animar)}>
        <Logo tone="branco" className="text-5xl" />
        <p className="max-w-60 text-base leading-snug text-white/95">
          Tudo o que vence, num lugar só. Para vocês dois.
        </p>
      </div>

      <div className="flex-1" />

      <div className="flex flex-col gap-3" style={estiloAparece(ATRASO_BOTAO_MS, animar)}>
        {isSigningIn ? (
          <div
            role="status"
            className="bg-marinho flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl text-white"
          >
            <span
              aria-hidden="true"
              className="size-5 animate-spin rounded-full border-2 border-white/40 border-t-white"
            />
            <span className="font-medium">Entrando…</span>
          </div>
        ) : (
          <Button
            type="button"
            className="bg-marinho hover:bg-marinho/90 min-h-11 w-full gap-2.5 rounded-2xl font-medium text-white"
            onClick={() => void handleSignIn()}
          >
            <span className="text-marinho flex size-5.5 items-center justify-center rounded-full bg-white text-[13px] font-semibold">
              G
            </span>
            Entrar com Google
          </Button>
        )}

        <p className="text-texto-secundario text-center text-xs">
          Suas contas ficam no seu Google Drive.
        </p>

        {error && (
          <p role="alert" className="text-destructive text-center text-sm">
            {error}
          </p>
        )}
      </div>
    </main>
  )
}
