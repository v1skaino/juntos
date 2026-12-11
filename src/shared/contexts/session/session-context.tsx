import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { authService } from '@/shared/service/auth/service'
import type { StoredToken } from '@/shared/service/auth/resolve-stored-token'
import { tokenStore } from '@/shared/service/auth/token-store'
import { configureGoogleApi } from '@/shared/service/instance'
import { MissingScopeError, SessionStatus } from './types'
import type { SessionContextValue, SessionUser } from './types'

export const SessionContext = createContext<SessionContextValue | null>(null)

type SessionProviderProps = {
  children: ReactNode
}

function SessionProvider({ children }: SessionProviderProps) {
  // Lê o token salvo uma única vez, via inicializador tardio do `useState`
  // (não num efeito nem lendo um ref durante a renderização), para já nascer
  // com o status correto em vez de passar por `Loading` quando não há nada
  // salvo.
  const [bootToken] = useState<StoredToken | null>(() => tokenStore.load(Date.now()))
  const tokenRef = useRef<StoredToken | null>(bootToken)

  const [status, setStatus] = useState<SessionStatus>(() =>
    bootToken ? SessionStatus.Loading : SessionStatus.SignedOut,
  )
  const [user, setUser] = useState<SessionUser | null>(null)
  const expiryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearExpiryTimer = useCallback(() => {
    if (expiryTimerRef.current !== null) {
      clearTimeout(expiryTimerRef.current)
      expiryTimerRef.current = null
    }
  }, [])

  const scheduleExpiry = useCallback(
    (token: StoredToken) => {
      clearExpiryTimer()
      const delay = Math.max(token.expiresAt - Date.now(), 0)
      expiryTimerRef.current = setTimeout(() => {
        tokenRef.current = null
        tokenStore.clear()
        setStatus(SessionStatus.Expired)
      }, delay)
    },
    [clearExpiryTimer],
  )

  const handleUnauthorized = useCallback(() => {
    clearExpiryTimer()
    tokenRef.current = null
    tokenStore.clear()
    setStatus(SessionStatus.Expired)
  }, [clearExpiryTimer])

  const getAccessToken = useCallback((): string | null => {
    return tokenRef.current?.accessToken ?? null
  }, [])

  // Registra o `TokenSource` usado pelo `googleFetch` em todas as chamadas às
  // APIs do Google: lê o token sempre do ref (nunca de um valor capturado).
  useEffect(() => {
    configureGoogleApi({
      getAccessToken,
      onUnauthorized: handleUnauthorized,
    })
  }, [getAccessToken, handleUnauthorized])

  // Boot: se havia um token salvo e válido, agenda a expiração dele e busca
  // os dados do usuário (sem token salvo, o status inicial já é `SignedOut`,
  // nada a fazer aqui).
  useEffect(() => {
    if (!bootToken) {
      return
    }

    scheduleExpiry(bootToken)

    authService
      .getUserInfo()
      .then((info) => {
        setUser(info)
        setStatus(SessionStatus.SignedIn)
      })
      .catch(() => {
        tokenRef.current = null
        tokenStore.clear()
        setStatus(SessionStatus.SignedOut)
      })

    return () => {
      clearExpiryTimer()
    }
  }, [bootToken, clearExpiryTimer, scheduleExpiry])

  const authenticate = useCallback(
    async (hint?: string) => {
      const token = await authService.requestToken({ hint })

      if (!authService.hasRequiredScopes(token)) {
        await authService.revoke(token)
        throw new MissingScopeError()
      }

      tokenStore.save(token)
      tokenRef.current = token
      scheduleExpiry(token)

      const info = await authService.getUserInfo()
      setUser(info)
      setStatus(SessionStatus.SignedIn)
    },
    [scheduleExpiry],
  )

  const signIn = useCallback(() => authenticate(undefined), [authenticate])
  const reconnect = useCallback(() => authenticate(user?.email), [authenticate, user])

  const signOut = useCallback(async () => {
    clearExpiryTimer()
    const token = tokenRef.current
    tokenRef.current = null
    tokenStore.clear()
    setUser(null)
    setStatus(SessionStatus.SignedOut)

    if (token) {
      try {
        await authService.revoke(token)
      } catch {
        // Revogar é best-effort: a sessão local já foi limpa de qualquer jeito.
      }
    }
  }, [clearExpiryTimer])

  const value = useMemo<SessionContextValue>(
    () => ({ status, user, signIn, reconnect, signOut, getAccessToken }),
    [status, user, signIn, reconnect, signOut, getAccessToken],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export { SessionProvider }
