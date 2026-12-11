import { useContext } from 'react'
import { SessionContext } from '@/shared/contexts/session/session-context'
import type { SessionContextValue } from '@/shared/contexts/session/types'

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext)

  if (!context) {
    throw new Error('useSession precisa estar dentro de SessionProvider')
  }

  return context
}
