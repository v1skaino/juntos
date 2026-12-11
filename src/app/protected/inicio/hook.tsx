import { useCallback, useState } from 'react'
import { useSession } from '@/shared/hooks/use-session'

type UseInicioPage = {
  error: string | null
  handleSignOut(): Promise<void>
}

export function useInicioPage(): UseInicioPage {
  const { signOut } = useSession()
  const [error, setError] = useState<string | null>(null)

  const handleSignOut = useCallback(async () => {
    setError(null)

    try {
      await signOut()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível sair')
    }
  }, [signOut])

  return { error, handleSignOut }
}
