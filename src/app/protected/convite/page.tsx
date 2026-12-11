import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/shared/components/ui/button'
import { useCena } from '@/shared/hooks/use-cena'
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion'
import { cn } from '@/shared/utils/cn'
import { useConvitePage } from './hook'

// Depois de enviar (ou pular) o convite, a pessoa cai na tela inicial do app
// logado — hoje a única rota disponível é `/teste`.
const APP_HOME = '/teste'

// Textos exatamente como no protótipo aprovado (`docs/prototipos/convite.html`).
const PASSOS = [
  'A pessoa recebe um e-mail do Google avisando que você compartilhou a planilha.',
  'Ela abre o junto$, entra com o Google e toca em "Já recebi um convite".',
  'Pronto: vocês dois veem e marcam as mesmas contas.',
] as const

function vemDaCriacao(state: unknown): boolean {
  return Boolean(
    state && typeof state === 'object' && 'aposCriar' in state && state.aposCriar === true,
  )
}

// Entrada "sobe" do protótipo: cada bloco nasce 14px abaixo e transparente, e
// sobe para o lugar 0,45s depois do atraso escalonado (campo e botão ~0,85s,
// passo a passo ~1s, "Convidar depois" ~1,15s). Sem o CSS de keyframes (este
// arquivo não pode tocar o `index.css` compartilhado), a entrada é uma
// transição comum disparada por uma troca de estado logo depois de montar —
// com `prefers-reduced-motion`, o estado já nasce final e nada transiciona.
function useEntrada(reducedMotion: boolean): boolean {
  const [entrou, setEntrou] = useState(reducedMotion)

  useEffect(() => {
    if (reducedMotion) {
      return
    }

    const id = requestAnimationFrame(() => setEntrou(true))
    return () => cancelAnimationFrame(id)
  }, [reducedMotion])

  return entrou
}

function classesEntrada(entrou: boolean, reducedMotion: boolean, atrasoMs: number): string {
  if (reducedMotion) {
    return ''
  }

  return cn(
    'transition-all duration-[450ms] ease-out',
    `[transition-delay:${atrasoMs}ms]`,
    entrou ? 'translate-y-0 opacity-100' : 'translate-y-3.5 opacity-0',
  )
}

export function ConvitePage() {
  useCena('topo')

  const navigate = useNavigate()
  const location = useLocation()
  const reducedMotion = useReducedMotion()
  const entrou = useEntrada(reducedMotion)
  const aposCriar = vemDaCriacao(location.state)

  const { register, onSubmit, emailError, submitError, successMessage, isSubmitting } =
    useConvitePage()

  const irParaInicio = () => navigate(APP_HOME)

  return (
    <main className="flex min-h-screen flex-col gap-6 px-6 py-7">
      {!aposCriar && (
        <button
          type="button"
          aria-label="Voltar"
          onClick={() => navigate(-1)}
          className="-m-2 flex min-h-11 min-w-11 items-center justify-center self-start text-2xl leading-none text-white"
        >
          ‹
        </button>
      )}

      <h1 className="text-[28px] leading-[1.15] font-semibold text-white">
        Convidar para
        <br />
        dividir as contas
      </h1>

      {successMessage ? (
        <div className="mt-8 flex flex-col gap-3 rounded-lg bg-white p-4">
          <p className="text-marinho text-sm">{successMessage}</p>

          <Button type="button" className="min-h-11 w-full" onClick={irParaInicio}>
            Continuar
          </Button>
        </div>
      ) : (
        <>
          <form
            onSubmit={onSubmit}
            noValidate
            className={cn('mt-14 flex flex-col gap-3', classesEntrada(entrou, reducedMotion, 850))}
          >
            <div className="flex flex-col gap-0.5 rounded-lg bg-white px-4 py-3 shadow-[inset_0_0_0_1px_var(--color-divisoria)]">
              <label htmlFor="invite-email" className="text-texto-secundario text-xs">
                E-mail do Google da pessoa
              </label>
              <input
                id="invite-email"
                type="email"
                autoComplete="email"
                placeholder="nome@gmail.com"
                aria-invalid={emailError ? true : undefined}
                aria-describedby={emailError ? 'invite-email-error' : undefined}
                className="text-marinho placeholder:text-muted-foreground text-[17px] outline-none"
                {...register('email')}
              />
            </div>

            {emailError && (
              <p id="invite-email-error" role="alert" className="text-destructive text-sm">
                {emailError}
              </p>
            )}

            <Button type="submit" className="min-h-11 w-full text-base" disabled={isSubmitting}>
              Enviar convite
            </Button>

            {submitError && (
              <p role="alert" className="text-destructive text-sm">
                {submitError}
              </p>
            )}
          </form>

          <div className={classesEntrada(entrou, reducedMotion, 1000)}>
            <h2 className="text-marinho mb-3 text-[15px] font-semibold">O que acontece depois</h2>

            <ol className="flex flex-col gap-3">
              {PASSOS.map((passo, indice) => (
                <li
                  key={passo}
                  className="text-texto-secundario flex items-start gap-3 text-sm leading-snug"
                >
                  <span className="text-coral-1 bg-coral-4 flex size-6 flex-none items-center justify-center rounded-full text-[13px] font-semibold">
                    {indice + 1}
                  </span>
                  <span>{passo}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className={cn('mt-auto', classesEntrada(entrou, reducedMotion, 1150))}>
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 w-full text-[15px]"
              onClick={irParaInicio}
            >
              Convidar depois
            </Button>

            <p className="text-texto-secundario mt-1 text-center text-xs">
              Dá para convidar quando quiser em Ajustes.
            </p>
          </div>
        </>
      )}
    </main>
  )
}
