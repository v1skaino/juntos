import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { authService } from '@/shared/service/auth/service'
import type { StoredToken } from '@/shared/service/auth/resolve-stored-token'
import { tokenStore } from '@/shared/service/auth/token-store'
import { GoogleApiError } from '@/shared/service/google-api-error'
import { LoginError } from '@/shared/service/auth/login-error'
import { configureGoogleApi } from '@/shared/service/instance'
import { SessionContext } from './context'
import { MissingScopeError, SessionStatus } from './types'
import type { SessionContextValue, SessionUser } from './types'

// `setTimeout` trunca atrasos maiores que isso para 1, disparando quase
// imediato; nenhum token dura tanto, mas limita por segurança.
const MAX_TIMEOUT_DELAY = 2_147_483_647

type SessionProviderProps = {
  children: ReactNode
}

function SessionProvider({ children }: SessionProviderProps) {
  // Lê o token salvo uma única vez, via inicializador tardio do `useState`
  // (não num efeito nem lendo um ref durante a renderização), para já nascer
  // com o status correto em vez de passar por `Loading` quando não há nada
  // salvo.
  //
  // Antes do token salvo, confere se o app está voltando do login por
  // redirecionamento (token ou erro no hash da URL): esse token tem
  // prioridade sobre o salvo.
  const [redirect] = useState(() => authService.takeRedirectResult())
  const redirectToken = redirect.kind === 'token' ? redirect.token : null
  const [bootToken] = useState<StoredToken | null>(() =>
    redirectToken ? null : tokenStore.load(Date.now()),
  )
  const tokenRef = useRef<StoredToken | null>(bootToken)
  const redirectHandledRef = useRef(false)

  const [status, setStatus] = useState<SessionStatus>(() =>
    bootToken || redirectToken ? SessionStatus.Loading : SessionStatus.SignedOut,
  )
  const [redirectError, setRedirectError] = useState<Error | null>(() =>
    redirect.kind === 'error' ? new LoginError(redirect.code, { cause: redirect.detail }) : null,
  )
  const [user, setUser] = useState<SessionUser | null>(null)
  const expiryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Espelha `status` num ref para que callbacks estáveis (`handleUnauthorized`,
  // o timer de expiração) consigam ler o status atual sem precisar recriar a
  // função a cada mudança — e sem ler/escrever ref durante a renderização.
  const statusRef = useRef<SessionStatus>(status)
  useEffect(() => {
    statusRef.current = status
  }, [status])

  const clearExpiryTimer = useCallback(() => {
    if (expiryTimerRef.current !== null) {
      clearTimeout(expiryTimerRef.current)
      expiryTimerRef.current = null
    }
  }, [])

  const scheduleExpiry = useCallback(
    (token: StoredToken) => {
      clearExpiryTimer()
      const delay = Math.min(Math.max(token.expiresAt - Date.now(), 0), MAX_TIMEOUT_DELAY)
      expiryTimerRef.current = setTimeout(() => {
        // Só expira quem estava de fato logado: evita que um timer deixado
        // rodando (ex.: depois de um sign-out) jogue a sessão para
        // `Expired` e mostre as rotas protegidas sem usuário.
        if (statusRef.current !== SessionStatus.SignedIn) {
          return
        }

        tokenRef.current = null
        tokenStore.clear()
        setStatus(SessionStatus.Expired)
      }, delay)
    },
    [clearExpiryTimer],
  )

  const handleUnauthorized = useCallback(() => {
    // Mesma guarda do timer: um 401 de uma chamada que já estava em voo
    // (ex.: durante o boot, durante `authenticate`, ou depois de um
    // sign-out) não deve levar quem já está deslogado/carregando para
    // `Expired`.
    if (statusRef.current !== SessionStatus.SignedIn) {
      return
    }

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
      .catch((err: unknown) => {
        // O timer de expiração agendado acima não serve mais: sem isso ele
        // fica pendente e, mais tarde, jogaria a sessão para `Expired`
        // mesmo com o usuário já deslogado.
        clearExpiryTimer()
        tokenRef.current = null

        // 401: o token salvo não é mais válido, então apaga de vez.
        // Qualquer outro erro (rede, etc.): mantém o token salvo — a tela
        // volta para o login, mas a próxima vez que o app abrir tenta de
        // novo com o mesmo token em vez de forçar um novo login.
        if (err instanceof GoogleApiError && err.statusCode === 401) {
          tokenStore.clear()
        }

        setStatus(SessionStatus.SignedOut)
      })

    return () => {
      clearExpiryTimer()
    }
  }, [bootToken, clearExpiryTimer, scheduleExpiry])

  // Parte comum a todo login (popup ou redirecionamento): confere o escopo,
  // salva o token e busca os dados do usuário.
  const completeSignIn = useCallback(
    async (token: StoredToken) => {
      if (!authService.hasRequiredScopes(token)) {
        try {
          await authService.revoke(token)
        } catch (err) {
          // Revogar é best-effort: mesmo se falhar, quem pediu o login
          // precisa saber que faltou o escopo (é isso que importa aqui).
          console.warn('Falha ao revogar token sem o escopo necessário', err)
        }

        throw new MissingScopeError()
      }

      tokenStore.save(token)
      tokenRef.current = token
      scheduleExpiry(token)

      try {
        const info = await authService.getUserInfo()
        setUser(info)
        setRedirectError(null)
        setStatus(SessionStatus.SignedIn)
      } catch (err) {
        // Desfaz o que foi salvo acima: sem isso o timer agendado continua
        // vivo e, lá na frente, jogaria para `Expired` uma sessão que nunca
        // chegou a `SignedIn`.
        clearExpiryTimer()
        tokenRef.current = null
        tokenStore.clear()
        throw err
      }
    },
    [clearExpiryTimer, scheduleExpiry],
  )

  // Chama `requestToken` sem nenhum `await` antes: no iPhone o popup do
  // Google só abre se for pedido dentro do próprio toque no botão.
  const authenticate = useCallback(
    async (hint?: string) => {
      // Um erro antigo do redirecionamento não vale mais para esta tentativa.
      setRedirectError(null)
      const token = await authService.requestToken({ hint })
      await completeSignIn(token)
    },
    [completeSignIn],
  )

  // Volta do login por redirecionamento com token: segue o mesmo caminho do
  // popup. O ref evita processar duas vezes (efeitos rodam duas vezes no
  // StrictMode).
  useEffect(() => {
    if (!redirectToken || redirectHandledRef.current) {
      return
    }

    redirectHandledRef.current = true
    completeSignIn(redirectToken).catch((err: unknown) => {
      console.warn('Falha ao concluir o login por redirecionamento', err)
      setRedirectError(err instanceof Error ? err : new LoginError('unknown', { cause: err }))
      setStatus(SessionStatus.SignedOut)
    })
  }, [redirectToken, completeSignIn])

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
      } catch (err) {
        // Revogar é best-effort: a sessão local já foi limpa de qualquer
        // jeito, mas o problema não pode passar em silêncio.
        console.warn('Falha ao revogar o token ao sair', err)
      }
    }
  }, [clearExpiryTimer])

  const value = useMemo<SessionContextValue>(
    () => ({ status, user, signIn, reconnect, signOut, getAccessToken, redirectError }),
    [status, user, signIn, reconnect, signOut, getAccessToken, redirectError],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export { SessionProvider }
