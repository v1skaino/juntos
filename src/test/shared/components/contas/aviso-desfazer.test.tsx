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

function ConsumidorDuplo() {
  const { avisarExclusao } = useAvisoDesfazer()
  return (
    <div>
      <button onClick={() => avisarExclusao('Primeira conta apagada')}>Primeira</button>
      <button onClick={() => avisarExclusao('Segunda conta apagada')}>Segunda</button>
    </div>
  )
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

  it('fica acima da barra de navegação e do "+"', () => {
    const { Wrapper } = montar()
    render(<Consumidor />, { wrapper: Wrapper })

    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))

    const aviso = screen.getByText(/Conta apagada/).closest('[role="status"]')
    expect(aviso).toHaveClass('bottom-[calc(110px+env(safe-area-inset-bottom))]')
    expect(aviso).not.toHaveClass('bottom-20')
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

  it('uma nova exclusão substitui o aviso anterior e reinicia os 10 s', () => {
    const { Wrapper } = montar()
    render(<ConsumidorDuplo />, { wrapper: Wrapper })

    fireEvent.click(screen.getByRole('button', { name: 'Primeira' }))
    act(() => vi.advanceTimersByTime(6_000))
    expect(screen.getByText(/Primeira conta apagada/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Segunda' }))
    expect(screen.queryByText(/Primeira conta apagada/)).not.toBeInTheDocument()
    expect(screen.getByText(/Segunda conta apagada/)).toBeInTheDocument()

    // já tinham se passado 6 s desde a primeira (12 s no total), mas o
    // aviso da segunda reiniciou a contagem: ainda não devem ter se
    // passado os 10 s dela (só mais 6 s).
    act(() => vi.advanceTimersByTime(6_000))
    expect(screen.getByText(/Segunda conta apagada/)).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(4_001))
    expect(screen.queryByText(/Segunda conta apagada/)).not.toBeInTheDocument()
  })

  it('desmontar com o aviso pendente limpa o timer', () => {
    const { Wrapper } = montar()
    const { unmount } = render(<Consumidor />, { wrapper: Wrapper })

    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    const limparSpy = vi.spyOn(globalThis, 'clearTimeout')

    unmount()

    expect(limparSpy).toHaveBeenCalled()
    limparSpy.mockRestore()
  })
})
