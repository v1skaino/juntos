import { useRegisterSW } from 'virtual:pwa-register/react'

function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null

  return (
    <div
      role="status"
      className="bg-foreground text-background fixed inset-x-0 bottom-0 z-50 flex items-center justify-between gap-3 px-4 py-2"
    >
      <p className="text-sm">Nova versão do Junto$ disponível.</p>
      <button
        type="button"
        className="bg-background text-foreground min-h-11 shrink-0 rounded-md px-4 text-sm font-medium"
        onClick={() => updateServiceWorker(true)}
      >
        Atualizar
      </button>
    </div>
  )
}

export { UpdatePrompt }
