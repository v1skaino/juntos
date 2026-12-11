import { createContext } from 'react'
import type { Pose } from '@/shared/components/cena-ondas/poses'

export type CenaContextValue = {
  // pose atual; `null` enquanto nenhuma página declarou a sua
  pose: Pose | null
  // a primeira pose foi `login` e as ondas ainda estão subindo da base; volta
  // a `false` quando a abertura termina ou na primeira troca de pose
  abertura: boolean
  // sentido da última troca de pose (define a ordem do escalonamento)
  sentido: 'sobe' | 'desce'
  setPose: (pose: Pose) => void
  encerrarAbertura: () => void
}

// Separado de `cena-provider.tsx` só para esse arquivo não exportar nada além
// do componente (evita o aviso do `react-refresh/only-export-components`).
export const CenaContext = createContext<CenaContextValue | null>(null)
