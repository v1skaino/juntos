import { useContext } from 'react'
import { SpreadsheetContext } from '@/shared/contexts/spreadsheet/context'
import type { SpreadsheetContextValue } from '@/shared/contexts/spreadsheet/types'

export function useSpreadsheet(): SpreadsheetContextValue {
  const context = useContext(SpreadsheetContext)

  if (!context) {
    throw new Error('useSpreadsheet precisa estar dentro de SpreadsheetProvider')
  }

  return context
}
