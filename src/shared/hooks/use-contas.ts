import { useContext } from 'react'
import { ContasContext, type ContasContextValue } from '@/shared/contexts/contas/context'

export function useContas(): ContasContextValue {
  const context = useContext(ContasContext)

  if (!context) {
    throw new Error('useContas precisa estar dentro de ContasProvider')
  }

  return context
}
