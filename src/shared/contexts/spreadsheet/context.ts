import { createContext } from 'react'
import type { SpreadsheetContextValue } from './types'

// Separado de `spreadsheet-context.tsx` só para esse arquivo não exportar
// nada além do componente `SpreadsheetProvider` (evita o aviso do
// `react-refresh/only-export-components`), igual ao padrão de
// `contexts/session/context.ts`.
export const SpreadsheetContext = createContext<SpreadsheetContextValue | null>(null)
