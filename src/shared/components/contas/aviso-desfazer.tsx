import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useContas } from '@/shared/hooks/use-contas'

// Por quanto tempo o aviso fica na tela antes de sumir sozinho.
const DURACAO_MS = 10_000

export type AvisoDesfazerContextValue = {
  /** Mostra "{texto} · Desfazer" por 10 s; Desfazer chama `useContas().desfazer`. */
  avisarExclusao(texto: string): void
}

const AvisoDesfazerContext = createContext<AvisoDesfazerContextValue | null>(null)

export type AvisoDesfazerProviderProps = {
  children: ReactNode
}

// Toda exclusão passa por aqui depois de confirmada: guarda o texto do
// aviso por `DURACAO_MS` e, se a pessoa tocar "Desfazer" antes disso, chama
// `useContas().desfazer()`. Uma nova exclusão substitui o aviso anterior e
// reinicia os `DURACAO_MS`. Como chama `useContas()` no próprio corpo, só
// pode ser montado dentro da árvore do `ContasProvider`: ele já está montado
// uma vez só em `ContasRoutes` (`protected-routes.tsx`), dentro do
// `EstadoDasContas` — nunca direto no `AppLayout`, que também cobre
// `/planilha` e `/convite`, sem contas carregadas. O aviso fica acima da
// barra de navegação e do "+" (110 px + a área segura do iPhone).
export function AvisoDesfazerProvider({ children }: AvisoDesfazerProviderProps) {
  const { desfazer } = useContas()
  const [texto, setTexto] = useState<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    },
    [],
  )

  const avisarExclusao = useCallback((novoTexto: string) => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setTexto(novoTexto)
    timerRef.current = setTimeout(() => setTexto(null), DURACAO_MS)
  }, [])

  const lidarComDesfazer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setTexto(null)
    void desfazer()
  }, [desfazer])

  return (
    <AvisoDesfazerContext.Provider value={{ avisarExclusao }}>
      {children}
      {texto !== null && (
        <div
          role="status"
          className="bg-forte fixed inset-x-4 bottom-[calc(110px+env(safe-area-inset-bottom))] z-40 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm text-white"
        >
          <span>{texto} · </span>
          <button
            type="button"
            onClick={lidarComDesfazer}
            className="min-h-11 font-medium underline"
          >
            Desfazer
          </button>
        </div>
      )}
    </AvisoDesfazerContext.Provider>
  )
}

export function useAvisoDesfazer(): AvisoDesfazerContextValue {
  const context = useContext(AvisoDesfazerContext)

  if (!context) {
    throw new Error('useAvisoDesfazer precisa estar dentro de AvisoDesfazerProvider')
  }

  return context
}
