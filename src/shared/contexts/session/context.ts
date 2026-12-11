import { createContext } from 'react'
import type { SessionContextValue } from './types'

// Separado de `session-context.tsx` só para esse arquivo não exportar nada
// além do componente `SessionProvider` (evita o aviso do
// `react-refresh/only-export-components`).
export const SessionContext = createContext<SessionContextValue | null>(null)
