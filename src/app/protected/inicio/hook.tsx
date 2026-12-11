import { useCallback, useState } from 'react'
import type { SessionUser } from '@/shared/contexts/session/types'
import { useSession } from '@/shared/hooks/use-session'

type UseInicioPage = {
  user: SessionUser | null
  error: string | null
  handleSignOut(): Promise<void>
}

export function useInicioPage(): UseInicioPage {
  const { user, signOut } = useSession()
  const [error, setError] = useState<string | null>(null)

  const handleSignOut = useCallback(async () => {
    setError(null)

    try {
      await signOut()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível sair')
    }
  }, [signOut])

  return { user, error, handleSignOut }
}
