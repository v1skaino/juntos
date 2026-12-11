import { useCallback, useState } from 'react'
import { useSession } from '@/shared/hooks/use-session'

type UseLoginPage = {
  error: string | null
  isSigningIn: boolean
  handleSignIn(): Promise<void>
}

export function useLoginPage(): UseLoginPage {
  const { signIn } = useSession()
  const [error, setError] = useState<string | null>(null)
  const [isSigningIn, setIsSigningIn] = useState(false)

  const handleSignIn = useCallback(async () => {
    setError(null)
    setIsSigningIn(true)

    try {
      await signIn()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar com o Google')
    } finally {
      setIsSigningIn(false)
    }
  }, [signIn])

  return { error, isSigningIn, handleSignIn }
}
