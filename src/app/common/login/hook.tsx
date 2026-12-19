import { useCallback, useState } from 'react'
import { loginErrorMessage } from '@/shared/contexts/session/login-error-message'
import { useSession } from '@/shared/hooks/use-session'

type UseLoginPage = {
  error: string | null
  isSigningIn: boolean
  handleSignIn(): Promise<void>
}

export function useLoginPage(): UseLoginPage {
  const { signIn, redirectError } = useSession()
  // Começa com o erro que voltou do login por redirecionamento, se houver.
  const [error, setError] = useState<string | null>(() =>
    redirectError ? loginErrorMessage(redirectError) : null,
  )
  const [isSigningIn, setIsSigningIn] = useState(false)

  // `signIn` é chamado sem nenhum `await` antes: no iPhone o popup do Google
  // só abre se for pedido dentro do próprio toque.
  const handleSignIn = useCallback(async () => {
    setError(null)
    setIsSigningIn(true)

    try {
      await signIn()
    } catch (err) {
      console.warn('Falha ao entrar com o Google', err)
      setError(loginErrorMessage(err))
    } finally {
      setIsSigningIn(false)
    }
  }, [signIn])

  return { error, isSigningIn, handleSignIn }
}
