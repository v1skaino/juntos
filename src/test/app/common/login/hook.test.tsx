import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLoginPage } from '@/app/common/login/hook'
import { MissingScopeError } from '@/shared/contexts/session/types'
import { LoginError } from '@/shared/service/auth/login-error'

const signIn = vi.fn()
let redirectError: Error | null = null

vi.mock('@/shared/hooks/use-session', () => ({
  useSession: () => ({ signIn, redirectError }),
}))

const GENERIC = 'Não deu para entrar com o Google. Tente de novo.'

describe('useLoginPage', () => {
  beforeEach(() => {
    signIn.mockReset()
    redirectError = null
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('login mostra a explicação de permissão quando o usuário desmarca o Drive', async () => {
    signIn.mockRejectedValueOnce(new MissingScopeError())

    const { result } = renderHook(() => useLoginPage())

    await act(async () => {
      await result.current.handleSignIn()
    })

    expect(result.current.error).toBe(
      'O Junto$ precisa de acesso aos arquivos que ele cria no seu Drive para guardar suas contas. Marque essa permissão e tente de novo.',
    )
    // O botão "Entrar" volta para dar para tentar de novo.
    expect(result.current.isSigningIn).toBe(false)
  })

  it('popup fechado mostra a mensagem em português', async () => {
    signIn.mockRejectedValueOnce(new LoginError('popup_closed'))

    const { result } = renderHook(() => useLoginPage())

    await act(async () => {
      await result.current.handleSignIn()
    })

    expect(result.current.error).toBe(
      'O login foi fechado antes de terminar. Toque em Entrar para tentar de novo.',
    )
  })

  it('acesso negado mostra a mensagem em português', async () => {
    signIn.mockRejectedValueOnce(new LoginError('access_denied'))

    const { result } = renderHook(() => useLoginPage())

    await act(async () => {
      await result.current.handleSignIn()
    })

    expect(result.current.error).toBe(
      'Você não permitiu o acesso. Toque em Entrar para tentar de novo.',
    )
  })

  it('erro qualquer (ex.: texto do Google em inglês) vira a mensagem genérica e vai para o console', async () => {
    const original = new Error('Popup window closed by some English text')
    signIn.mockRejectedValueOnce(original)

    const { result } = renderHook(() => useLoginPage())

    await act(async () => {
      await result.current.handleSignIn()
    })

    expect(result.current.error).toBe(GENERIC)
    expect(console.warn).toHaveBeenCalledWith(expect.any(String), original)
  })

  it('mostra o erro que voltou do login por redirecionamento', () => {
    redirectError = new LoginError('access_denied')

    const { result } = renderHook(() => useLoginPage())

    expect(result.current.error).toBe(
      'Você não permitiu o acesso. Toque em Entrar para tentar de novo.',
    )
  })

  it('login limpa o erro ao tentar de novo', async () => {
    signIn.mockRejectedValueOnce(new Error('falhou'))
    signIn.mockResolvedValueOnce(undefined)

    const { result } = renderHook(() => useLoginPage())

    await act(async () => {
      await result.current.handleSignIn()
    })
    expect(result.current.error).toBe(GENERIC)

    let pending: Promise<void> = Promise.resolve()
    act(() => {
      pending = result.current.handleSignIn()
    })
    expect(result.current.error).toBeNull()

    await act(async () => {
      await pending
    })
  })

  it('chama o signIn na mesma hora do toque, sem esperar nada antes', () => {
    signIn.mockReturnValue(new Promise<void>(() => undefined))

    const { result } = renderHook(() => useLoginPage())

    act(() => {
      void result.current.handleSignIn()
    })

    expect(signIn).toHaveBeenCalledTimes(1)
  })

  it('isSigningIn fica true enquanto o Google responde e volta a false ao terminar', async () => {
    let resolveSignIn: () => void = () => undefined
    signIn.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveSignIn = resolve
        }),
    )

    const { result } = renderHook(() => useLoginPage())

    expect(result.current.isSigningIn).toBe(false)

    let pending: Promise<void> = Promise.resolve()
    act(() => {
      pending = result.current.handleSignIn()
    })
    expect(result.current.isSigningIn).toBe(true)

    await act(async () => {
      resolveSignIn()
      await pending
    })
    expect(result.current.isSigningIn).toBe(false)
  })
})
