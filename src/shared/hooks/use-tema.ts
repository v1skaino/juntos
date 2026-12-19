import { useContext } from 'react'
import { TemaContext, type TemaContextValue } from '@/shared/contexts/tema/context'

export function useTema(): TemaContextValue {
  const context = useContext(TemaContext)

  if (!context) {
    throw new Error('useTema precisa estar dentro de TemaProvider')
  }

  return context
}
