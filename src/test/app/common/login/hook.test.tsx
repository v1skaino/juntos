import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useLoginPage } from '@/app/common/login/hook'
import { MissingScopeError } from '@/shared/contexts/session/types'

const signIn = vi.fn()

vi.mock('@/shared/hooks/use-session', () => ({
  useSession: () => ({ signIn }),
}))

describe('useLoginPage', () => {
  beforeEach(() => {
    signIn.mockReset()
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
  })

  it('login mostra a mensagem do erro e limpa ao tentar de novo', async () => {
    signIn.mockRejectedValueOnce(new Error('falhou'))
    signIn.mockResolvedValueOnce(undefined)

    const { result } = renderHook(() => useLoginPage())

    await act(async () => {
      await result.current.handleSignIn()
    })
    expect(result.current.error).toBe('falhou')

    let pending: Promise<void> = Promise.resolve()
    act(() => {
      pending = result.current.handleSignIn()
    })
    expect(result.current.error).toBeNull()

    await act(async () => {
      await pending
    })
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
