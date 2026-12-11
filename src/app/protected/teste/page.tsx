import { Button } from '@/shared/components/ui/button'
import { useCena } from '@/shared/hooks/use-cena'
import { useTestePage } from './hook'

export function TestePage() {
  useCena('topo')
  const { text, setText, rows, error, isSaving, isLoading, handleSave, handleRefresh } =
    useTestePage()

  return (
    <main className="flex flex-col gap-6 px-4 py-6">
      <h1 className="text-xl font-semibold">Teste</h1>

      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void handleSave()
        }}
      >
        <label htmlFor="teste-texto" className="text-sm font-medium">
          Texto
        </label>

        <input
          id="teste-texto"
          type="text"
          className="border-input bg-background min-h-11 w-full rounded-lg border px-3 text-sm"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />

        <Button type="submit" className="min-h-11" disabled={isSaving || !text.trim()}>
          Gravar
        </Button>

        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
      </form>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium">Linhas gravadas</h2>

          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={isLoading}
            onClick={() => void handleRefresh()}
          >
            Atualizar
          </Button>
        </div>

        <ul className="flex flex-col gap-2">
          {rows.map((row, index) => (
            <li
              key={`${index}-${row[0]}`}
              className="border-border rounded-lg border px-3 py-2 text-sm"
            >
              {row.join(' · ')}
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
