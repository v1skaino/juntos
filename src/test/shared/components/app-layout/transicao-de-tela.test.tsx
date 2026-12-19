import { act, fireEvent, render, screen } from '@testing-library/react'
import type { CSSProperties } from 'react'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TransicaoDeTela } from '@/shared/components/app-layout/transicao-de-tela'
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion'

vi.mock('@/shared/hooks/use-reduced-motion', () => ({
  useReducedMotion: vi.fn(() => false),
}))

function Tela({ nome, para }: { nome: string; para: string }) {
  const navigate = useNavigate()
  return (
    <div>
      <h1 className="entra" style={{ '--ordem': 0 } as CSSProperties}>
        {nome}
      </h1>
      <button onClick={() => navigate(para)}>Ir</button>
    </div>
  )
}

function renderTransicao() {
  return render(
    <MemoryRouter initialEntries={['/a']}>
      <Routes>
        <Route element={<TransicaoDeTela />}>
          <Route path="/a" element={<Tela nome="Tela A" para="/b" />} />
          <Route path="/b" element={<Tela nome="Tela B" para="/a" />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

function quadro() {
  return screen.getByTestId('transicao-de-tela')
}

describe('TransicaoDeTela', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.mocked(useReducedMotion).mockReturnValue(false)
  })

  it('trocar de rota anima o conteúdo: o de saída some em 0,2 s e o novo entra', () => {
    renderTransicao()
    expect(quadro()).toHaveAttribute('data-fase', 'entrando')

    fireEvent.click(screen.getByRole('button', { name: 'Ir' }))

    // a tela antiga continua na tela, saindo
    expect(quadro()).toHaveAttribute('data-fase', 'saindo')
    expect(screen.getByRole('heading', { name: 'Tela A' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Tela B' })).not.toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(200)
    })

    expect(quadro()).toHaveAttribute('data-fase', 'entrando')
    expect(screen.getByRole('heading', { name: 'Tela B' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Tela A' })).not.toBeInTheDocument()
  })

  it('com reduzir movimento troca direto, sem animar', () => {
    vi.mocked(useReducedMotion).mockReturnValue(true)
    renderTransicao()
    expect(quadro()).toHaveAttribute('data-fase', 'parada')

    fireEvent.click(screen.getByRole('button', { name: 'Ir' }))

    expect(quadro()).toHaveAttribute('data-fase', 'parada')
    expect(screen.getByRole('heading', { name: 'Tela B' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Tela A' })).not.toBeInTheDocument()
  })
})
