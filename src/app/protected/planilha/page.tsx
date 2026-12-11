import { Button } from '@/shared/components/ui/button'
import type { AppFile } from '@/shared/config/google/app-file'
import { usePlanilhaPage } from './hook'

function formatModifiedDate(modifiedTime: string): string {
  return new Date(modifiedTime).toLocaleDateString('pt-BR')
}

function candidateOwnerLabel(file: AppFile): string {
  return file.ownedByMe ? 'sua' : 'compartilhada'
}

export function PlanilhaPage() {
  const {
    status,
    contextError,
    candidates,
    error,
    isCreating,
    isOpeningShared,
    handleCreate,
    handleOpenShared,
    handleSelect,
    handleRefresh,
  } = usePlanilhaPage()

  if (status === 'error') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
        <h1 className="text-xl font-semibold">Planilha</h1>

        <p role="alert" className="text-destructive text-sm">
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
    <main className="flex min-h-screen flex-col items-center gap-6 px-4 py-10 text-center">
      <h1 className="text-xl font-semibold">Planilha</h1>

      {candidates.length > 0 && (
        <ul className="flex w-full max-w-xs flex-col gap-2">
          {candidates.map((file) => (
            <li key={file.id}>
              <button
                type="button"
                className="min-h-11 w-full rounded-lg border px-3 py-2 text-left text-sm"
                onClick={() => handleSelect(file)}
              >
                <span className="block font-medium">{file.name}</span>
                <span className="text-muted-foreground block text-xs">
                  {candidateOwnerLabel(file)} · {formatModifiedDate(file.modifiedTime)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex w-full max-w-xs flex-col gap-2">
        <Button
          type="button"
          className="min-h-11 w-full"
          disabled={isCreating}
          onClick={() => void handleCreate()}
        >
          Criar minha planilha
        </Button>

        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          disabled={isOpeningShared}
          onClick={() => void handleOpenShared()}
        >
          Abrir planilha compartilhada comigo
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
