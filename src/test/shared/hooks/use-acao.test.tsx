import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useAcao } from '@/shared/hooks/use-acao'

describe('useAcao', () => {
  it('fica ocupado durante a execução e libera ao terminar com sucesso', async () => {
    let liberar: () => void = () => undefined
    const fn = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          liberar = resolve
        }),
    )
    const { result } = renderHook(() => useAcao(fn))

    let promessa: Promise<boolean> = Promise.resolve(false)
    act(() => {
      promessa = result.current.executar()
    })
    await waitFor(() => expect(result.current.ocupado).toBe(true))
    expect(result.current.erro).toBeNull()

    await act(async () => {
      liberar()
      await expect(promessa).resolves.toBe(true)
    })

    expect(result.current.ocupado).toBe(false)
    expect(result.current.erro).toBeNull()
  })

  it('guarda a mensagem do erro lançado e libera o botão', async () => {
    const fn = vi.fn(() => Promise.reject(new Error('Essa conta já está paga.')))
    const { result } = renderHook(() => useAcao(fn))

    await act(async () => {
      await expect(result.current.executar()).resolves.toBe(false)
    })

    expect(result.current.ocupado).toBe(false)
    expect(result.current.erro).toBe('Essa conta já está paga.')
  })

  it('passa os argumentos para a função e limpar apaga o erro', async () => {
    const fn: (a: string, b: number) => Promise<never> = vi.fn(() =>
      Promise.reject(new Error('falhou')),
    )
    const { result } = renderHook(() => useAcao(fn))

    await act(async () => {
      await result.current.executar('a', 2)
    })
    expect(fn).toHaveBeenCalledWith('a', 2)
    expect(result.current.erro).toBe('falhou')

    act(() => result.current.limpar())
    expect(result.current.erro).toBeNull()
  })

  it('erro sem instância de Error cai numa mensagem padrão', async () => {
    const fn = vi.fn(() => Promise.reject('algo deu errado'))
    const { result } = renderHook(() => useAcao(fn))

    await act(async () => {
      await result.current.executar()
    })

    expect(result.current.erro).toBe('Não foi possível concluir a ação.')
  })
})
