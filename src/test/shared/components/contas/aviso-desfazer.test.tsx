import { act, render, screen } from '@testing-library/react'
import { fireEvent } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AvisoDesfazerProvider, useAvisoDesfazer } from '@/shared/components/contas/aviso-desfazer'
import { ContasContext, type ContasContextValue } from '@/shared/contexts/contas/context'

function Consumidor() {
  const { avisarExclusao } = useAvisoDesfazer()
  return <button onClick={() => avisarExclusao('Conta apagada')}>Apagar</button>
}

function montar(desfazer = vi.fn().mockResolvedValue(undefined)) {
  const valor = {
    status: 'ready',
    dados: null,
    error: null,
    recarregar: vi.fn(),
    acoes: {} as ContasContextValue['acoes'],
    desfazer,
  } satisfies ContasContextValue

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <ContasContext.Provider value={valor}>
        <AvisoDesfazerProvider>{children}</AvisoDesfazerProvider>
      </ContasContext.Provider>
    )
  }

  return { Wrapper, desfazer }
}

describe('AvisoDesfazer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('mostra "{texto} · Desfazer" e some depois de 10 s', () => {
    const { Wrapper } = montar()
    render(<Consumidor />, { wrapper: Wrapper })

    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(screen.getByText(/Conta apagada/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(10_000)
    })

    expect(screen.queryByText(/Conta apagada/)).not.toBeInTheDocument()
  })

  it('Desfazer chama useContas().desfazer', () => {
    const { Wrapper, desfazer } = montar()
    render(<Consumidor />, { wrapper: Wrapper })

    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))

    expect(desfazer).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(/Conta apagada/)).not.toBeInTheDocument()
  })

  it('useAvisoDesfazer fora do provider lança erro', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Consumidor />)).toThrow()
    spy.mockRestore()
  })
})
