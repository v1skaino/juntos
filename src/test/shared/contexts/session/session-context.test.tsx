import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SessionProvider } from '@/shared/contexts/session/session-context'
import { MissingScopeError, SessionStatus } from '@/shared/contexts/session/types'
import { LoginError } from '@/shared/service/auth/login-error'
import { useSession } from '@/shared/hooks/use-session'
import { authService } from '@/shared/service/auth/service'
import { readRedirectFromLocation } from '@/shared/service/auth/google-identity'
import { configureGoogleApi } from '@/shared/service/instance'
import { tokenStore } from '@/shared/service/auth/token-store'

vi.mock('@/shared/service/auth/service', () => ({
  authService: {
    requestToken: vi.fn(),
    hasRequiredScopes: vi.fn(),
    getUserInfo: vi.fn(),
    revoke: vi.fn(),
    takeRedirectResult: vi.fn(),
  },
}))

vi.mock('@/shared/service/auth/token-store', () => ({
  tokenStore: {
    load: vi.fn(),
    save: vi.fn(),
    clear: vi.fn(),
  },
}))

vi.mock('@/shared/service/instance', () => ({
  configureGoogleApi: vi.fn(),
}))

const NOW = 1_700_000_000_000

function renderSession() {
  return renderHook(() => useSession(), { wrapper: SessionProvider })
}

describe('SessionProvider', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)

    vi.mocked(tokenStore.load).mockReturnValue(null)
    vi.mocked(tokenStore.save).mockReset()
    vi.mocked(tokenStore.clear).mockReset()
    vi.mocked(authService.requestToken).mockReset()
    vi.mocked(authService.hasRequiredScopes).mockReset()
    vi.mocked(authService.getUserInfo).mockReset()
    vi.mocked(authService.revoke).mockReset()
    vi.mocked(configureGoogleApi).mockReset()
    vi.mocked(authService.takeRedirectResult).mockReset().mockReturnValue({ kind: 'none' })
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('falha ao buscar o usuário depois do login não deixa timer que leva para expirado', async () => {
    const token = { accessToken: 'tok', expiresAt: NOW + 1_000, scope: 'drive.file' }
    vi.mocked(authService.requestToken).mockResolvedValue(token)
    vi.mocked(authService.hasRequiredScopes).mockReturnValue(true)
    vi.mocked(authService.getUserInfo).mockRejectedValue(new Error('falhou'))

    const { result } = renderSession()

    expect(result.current.status).toBe(SessionStatus.SignedOut)

    await act(async () => {
      await expect(result.current.signIn()).rejects.toThrow('falhou')
    })

    expect(result.current.status).toBe(SessionStatus.SignedOut)
    expect(tokenStore.clear).toHaveBeenCalled()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000)
    })

    // Sem o timer de expiração vazando, avançar bem além do `expiresAt` do
    // token descartado não deve levar a sessão para `Expired`.
    expect(result.current.status).toBe(SessionStatus.SignedOut)
  })

  it('401 depois de sair não volta para expirado', async () => {
    const token = { accessToken: 'tok', expiresAt: NOW + 100_000, scope: 'drive.file' }
    vi.mocked(authService.requestToken).mockResolvedValue(token)
    vi.mocked(authService.hasRequiredScopes).mockReturnValue(true)
    vi.mocked(authService.getUserInfo).mockResolvedValue({ email: 'a@a.com', name: 'A' })
    vi.mocked(authService.revoke).mockResolvedValue(undefined)

    const { result } = renderSession()

    await act(async () => {
      await result.current.signIn()
    })
    expect(result.current.status).toBe(SessionStatus.SignedIn)

    await act(async () => {
      await result.current.signOut()
    })
    expect(result.current.status).toBe(SessionStatus.SignedOut)

    const onUnauthorized = vi.mocked(configureGoogleApi).mock.calls[0]?.[0]?.onUnauthorized
    expect(onUnauthorized).toBeDefined()

    act(() => {
      onUnauthorized?.()
    })

    // Um 401 tardio (de uma chamada que já estava em voo) não pode jogar
    // quem já saiu de volta para `Expired`.
    expect(result.current.status).toBe(SessionStatus.SignedOut)
  })

  it('volta do redirecionamento com token entra direto, confere o escopo e salva', async () => {
    const token = { accessToken: 'tok', expiresAt: NOW + 100_000, scope: 'drive.file' }
    vi.mocked(authService.takeRedirectResult).mockReturnValue({ kind: 'token', token })
    vi.mocked(authService.hasRequiredScopes).mockReturnValue(true)
    vi.mocked(authService.getUserInfo).mockResolvedValue({ email: 'a@a.com', name: 'A' })

    const { result } = renderSession()

    expect(result.current.status).toBe(SessionStatus.Loading)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(result.current.status).toBe(SessionStatus.SignedIn)
    expect(result.current.user).toEqual({ email: 'a@a.com', name: 'A' })
    expect(tokenStore.save).toHaveBeenCalledWith(token)
    expect(result.current.getAccessToken()).toBe('tok')
    expect(authService.requestToken).not.toHaveBeenCalled()
  })

  it('volta do redirecionamento sem o escopo do Drive mostra o erro de permissão', async () => {
    const token = { accessToken: 'tok', expiresAt: NOW + 100_000, scope: 'email' }
    vi.mocked(authService.takeRedirectResult).mockReturnValue({ kind: 'token', token })
    vi.mocked(authService.hasRequiredScopes).mockReturnValue(false)
    vi.mocked(authService.revoke).mockResolvedValue(undefined)

    const { result } = renderSession()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(result.current.status).toBe(SessionStatus.SignedOut)
    expect(result.current.redirectError).toBeInstanceOf(MissingScopeError)
    expect(tokenStore.save).not.toHaveBeenCalled()
  })

  it('volta do redirecionamento com erro fica deslogado e guarda o erro em português', () => {
    vi.mocked(authService.takeRedirectResult).mockReturnValue({
      kind: 'error',
      code: 'access_denied',
      detail: 'access_denied',
    })

    const { result } = renderSession()

    expect(result.current.status).toBe(SessionStatus.SignedOut)
    expect(result.current.redirectError).toBeInstanceOf(LoginError)
    expect(result.current.redirectError?.message).toBe(
      'Você não permitiu o acesso. Toque em Entrar para tentar de novo.',
    )
  })

  it('reconectar pede o token com o e-mail da conta como dica', async () => {
    const token = { accessToken: 'tok', expiresAt: NOW + 100_000, scope: 'drive.file' }
    vi.mocked(authService.requestToken).mockResolvedValue(token)
    vi.mocked(authService.hasRequiredScopes).mockReturnValue(true)
    vi.mocked(authService.getUserInfo).mockResolvedValue({ email: 'a@a.com', name: 'A' })

    const { result } = renderSession()

    await act(async () => {
      await result.current.signIn()
    })
    await act(async () => {
      await result.current.reconnect()
    })

    expect(authService.requestToken).toHaveBeenLastCalledWith({ hint: 'a@a.com' })
  })

  it('entrar limpa o erro do redirecionamento assim que começa', () => {
    vi.mocked(authService.takeRedirectResult).mockReturnValue({
      kind: 'error',
      code: 'access_denied',
      detail: 'access_denied',
    })
    vi.mocked(authService.requestToken).mockReturnValue(new Promise(() => undefined))

    const { result } = renderSession()
    expect(result.current.redirectError).not.toBeNull()

    act(() => {
      void result.current.signIn()
    })

    expect(result.current.redirectError).toBeNull()
  })

  it('login bem-sucedido deixa o erro do redirecionamento limpo', async () => {
    vi.mocked(authService.takeRedirectResult).mockReturnValue({
      kind: 'error',
      code: 'access_denied',
      detail: 'access_denied',
    })
    const token = { accessToken: 'tok', expiresAt: NOW + 100_000, scope: 'drive.file' }
    vi.mocked(authService.requestToken).mockResolvedValue(token)
    vi.mocked(authService.hasRequiredScopes).mockReturnValue(true)
    vi.mocked(authService.getUserInfo).mockResolvedValue({ email: 'a@a.com', name: 'A' })

    const { result } = renderSession()

    await act(async () => {
      await result.current.signIn()
    })

    expect(result.current.status).toBe(SessionStatus.SignedIn)
    expect(result.current.redirectError).toBeNull()
  })

  it('volta do Google com state errado mostra o erro, limpa o hash e não salva token', () => {
    window.sessionStorage.setItem('junto:oauth-state', 'certo')
    window.history.replaceState(
      null,
      '',
      '/#state=errado&access_token=tok&expires_in=3599&scope=drive.file',
    )
    vi.mocked(authService.takeRedirectResult).mockImplementation(() => readRedirectFromLocation())

    const { result } = renderSession()

    expect(result.current.status).toBe(SessionStatus.SignedOut)
    expect(result.current.redirectError?.message).toBe(
      'Não deu para entrar com o Google. Tente de novo.',
    )
    expect(window.location.hash).toBe('')
    expect(tokenStore.save).not.toHaveBeenCalled()
    expect(result.current.getAccessToken()).toBeNull()
  })
})
