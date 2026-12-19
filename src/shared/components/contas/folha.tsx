import { useEffect, useRef, type ReactNode } from 'react'

const SELETOR_FOCAVEIS = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

export type FolhaProps = {
  aberto: boolean
  titulo?: string
  onFechar(): void
  children: ReactNode
  /**
   * Conteúdo solto por cima da folha, fora do painel que desliza (ex.: o "+"
   * girado que vira "Fechar" no menu do "+"). Fica dentro do diálogo e do
   * foco preso, depois do conteúdo da folha.
   */
  porCima?: ReactNode
}

// Folha que sobe de baixo (topo curvo), com o fundo escurecido atrás: foco
// preso dentro dela enquanto aberta, Esc fecha e, ao fechar, o foco volta
// para quem a abriu. Respeita "reduzir movimento" (`motion-reduce`).
export function Folha({ aberto, titulo, onFechar, children, porCima }: FolhaProps) {
  const dialogoRef = useRef<HTMLDivElement>(null)
  const painelRef = useRef<HTMLDivElement>(null)
  const anteriorRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!aberto) return

    anteriorRef.current = document.activeElement as HTMLElement | null
    const painel = painelRef.current
    const focaveis = painel?.querySelectorAll<HTMLElement>(SELETOR_FOCAVEIS)
    ;(focaveis?.[0] ?? painel)?.focus()

    function lidarComTeclado(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        evento.preventDefault()
        onFechar()
        return
      }
      const dialogo = dialogoRef.current
      if (evento.key !== 'Tab' || !dialogo) return

      const navegaveis = dialogo.querySelectorAll<HTMLElement>(SELETOR_FOCAVEIS)
      if (navegaveis.length === 0) return
      const primeiro = navegaveis[0]
      const ultimo = navegaveis[navegaveis.length - 1]

      if (evento.shiftKey && document.activeElement === primeiro) {
        evento.preventDefault()
        ultimo.focus()
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault()
        primeiro.focus()
      }
    }

    document.addEventListener('keydown', lidarComTeclado)
    return () => {
      document.removeEventListener('keydown', lidarComTeclado)
      anteriorRef.current?.focus()
    }
  }, [aberto, onFechar])

  if (!aberto) return null

  return (
    <div
      ref={dialogoRef}
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      className="fixed inset-0 z-50"
    >
      <div
        data-testid="folha-fundo"
        aria-hidden="true"
        onClick={onFechar}
        className="bg-forte/35 absolute inset-0"
      />
      <div
        ref={painelRef}
        tabIndex={-1}
        className="bg-fundo motion-safe:animate-in motion-safe:slide-in-from-bottom absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-[32px] p-6 pb-8 outline-none motion-safe:duration-300"
      >
        {titulo && <h2 className="mb-4 text-lg font-semibold">{titulo}</h2>}
        {children}
      </div>
      {porCima}
    </div>
  )
}
