import { useEffect, useState } from 'react'
import { Button } from '@/shared/components/ui/button'
import type { AppFile } from '@/shared/config/google/app-file'
import { useCena } from '@/shared/hooks/use-cena'
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion'
import { cn } from '@/shared/utils/cn'
import { usePlanilhaPage } from './hook'

// Tempos do protótipo (`docs/prototipos/primeiro-acesso.html`): depois da
// transição das ondas, a saudação entra aos ~0,75 s e os botões aos ~0,95 s.
const SAUDACAO_ATRASO_MS = 750
const BOTOES_ATRASO_MS = 950

// Entrada do conteúdo (saudação, depois botões), sempre presente no DOM —
// só a opacidade/posição mudam — para não escapar de leitores de tela nem de
// testes. Com "reduzir movimento" o estado final já aparece direto.
function useEntrada(reduzirMovimento: boolean) {
  const [saudacaoPronta, setSaudacaoPronta] = useState(false)
  const [botoesProntos, setBotoesProntos] = useState(false)

  useEffect(() => {
    if (reduzirMovimento) {
      return
    }

    const timers = [
      window.setTimeout(() => setSaudacaoPronta(true), SAUDACAO_ATRASO_MS),
      window.setTimeout(() => setBotoesProntos(true), BOTOES_ATRASO_MS),
    ]

    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [reduzirMovimento])

  // Com "reduzir movimento" o estado final já vale direto, sem esperar o
  // timer (que nem chega a ser agendado).
  return {
    saudacaoVisivel: reduzirMovimento || saudacaoPronta,
    botoesVisiveis: reduzirMovimento || botoesProntos,
  }
}

function entradaClassName(visivel: boolean): string {
  return cn(
    'transition-all duration-500 ease-out',
    visivel ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0',
  )
}

function formatModifiedDate(modifiedTime: string): string {
  return new Date(modifiedTime).toLocaleDateString('pt-BR')
}

// `AppFile` ainda não guarda o nome de quem é dono da planilha (só
// `ownedByMe`). Por isso, para planilhas compartilhadas, mostra só
// "compartilhada" — o "De {dono}" do protótipo depende desse dado existir no
// arquivo e fica para quando o Drive passar a trazê-lo.
function candidateLabel(file: AppFile): string {
  return file.ownedByMe ? 'Sua' : 'compartilhada'
}

export function PlanilhaPage() {
  useCena('acesso')
  const reduzirMovimento = useReducedMotion()
  const { saudacaoVisivel, botoesVisiveis } = useEntrada(reduzirMovimento)

  const {
    status,
    contextError,
    candidates,
    error,
    isRefused,
    isCreating,
    isOpeningShared,
    firstName,
    handleCreate,
    handleOpenShared,
    handleSelect,
    handleRefresh,
  } = usePlanilhaPage()

  if (status === 'error') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
        <p role="alert" className="text-vencida text-sm">
          {contextError}
        </p>

        <Button
          type="button"
          className="min-h-11 w-full max-w-xs"
          onClick={() => void handleRefresh()}
        >
          Tentar de novo
        </Button>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen flex-col px-6 py-7 text-center">
      <div className={cn('mt-10 text-white', entradaClassName(saudacaoVisivel))}>
        <h1 className="text-4xl font-semibold tracking-tight">Oi, {firstName}.</h1>
        <p className="mx-auto mt-3 max-w-[260px] text-lg opacity-95">
          Falta só um passo: escolher onde as contas de vocês vão ficar.
        </p>
      </div>

      <div className="flex-1" />

      {candidates.length > 0 ? (
        <div className={entradaClassName(botoesVisiveis)}>
          <h2 className="text-marinho text-lg font-semibold">Qual planilha usar?</h2>

          <ul className="mt-3 flex flex-col gap-2">
            {candidates.map((file) => (
              <li key={file.id}>
                <button
                  type="button"
                  className="min-h-11 w-full rounded-2xl bg-white px-4 py-3 text-left"
                  onClick={() => handleSelect(file)}
                >
                  <span className="text-marinho block font-medium">{candidateLabel(file)}</span>
                  <span className="text-texto-secundario block min-w-0 truncate text-xs">
                    {file.name} · {formatModifiedDate(file.modifiedTime)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : isCreating ? (
        <p
          role="status"
          className={cn('text-marinho font-medium', entradaClassName(botoesVisiveis))}
        >
          Criando a planilha…
        </p>
      ) : isRefused ? (
        <div className={entradaClassName(botoesVisiveis)}>
          <p role="alert" className="text-vencida text-sm">
            {error}
          </p>

          <Button
            type="button"
            variant="outline"
            className="mt-3 min-h-11 w-full"
            disabled={isOpeningShared}
            onClick={() => void handleOpenShared()}
          >
            Escolher outra
          </Button>
        </div>
      ) : (
        <div className={entradaClassName(botoesVisiveis)}>
          <Button
            type="button"
            className="min-h-11 w-full"
            disabled={isCreating}
            onClick={() => void handleCreate()}
          >
            Criar a nossa planilha
          </Button>

          <Button
            type="button"
            variant="outline"
            className="mt-2.5 min-h-11 w-full"
            disabled={isOpeningShared}
            onClick={() => void handleOpenShared()}
          >
            Já recebi um convite
          </Button>

          <p className="text-texto-secundario mt-3 text-xs">
            A planilha fica no Google Drive de quem cria.
          </p>

          {error && (
            <p role="alert" className="text-vencida mt-2 text-sm">
              {error}
            </p>
          )}
        </div>
      )}
    </main>
  )
}
