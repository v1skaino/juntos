import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { MenuLancar } from '@/shared/components/app-layout/menu-lancar'

function OndeEstou() {
  const { pathname } = useLocation()
  return <p data-testid="rota">{pathname}</p>
}

function renderMenu(onFechar = vi.fn()) {
  render(
    <MemoryRouter initialEntries={['/resumo']}>
      <Routes>
        <Route path="*" element={<OndeEstou />} />
      </Routes>
      <MenuLancar aberto onFechar={onFechar} />
    </MemoryRouter>,
  )
  return onFechar
}

describe('MenuLancar', () => {
  it('mostra as 5 opções com os textos do protótipo', () => {
    renderMenu()

    expect(screen.getByRole('heading', { name: 'O que você quer lançar?' })).toBeInTheDocument()
    for (const texto of [
      'Conta ou compra',
      'à vista, parcelada ou assinatura',
      'Entrada',
      'salário, freela, reembolso',
      'Recebimento fixo',
      'cliente que paga todo mês',
      'Dívida sem data',
      'vai abatendo quando puder',
      'Cartão',
      'novo cartão de crédito',
    ]) {
      expect(screen.getByText(texto)).toBeInTheDocument()
    }
  })

  it.each([
    [/Conta ou compra/, '/lancar/conta'],
    [/Entrada/, '/lancar/entrada'],
    [/Recebimento fixo/, '/lancar/recebimento'],
    [/Dívida sem data/, '/lancar/divida'],
    [/^Cartão/, '/lancar/cartao'],
  ])('cada opção leva à rota /lancar/* (%s → %s)', (nome, rota) => {
    const onFechar = renderMenu()

    const link = screen.getByRole('link', { name: nome })
    expect(link).toHaveAttribute('href', rota)
    fireEvent.click(link)

    expect(screen.getByTestId('rota')).toHaveTextContent(rota)
    expect(onFechar).toHaveBeenCalled()
  })

  it('fechado não mostra nada', () => {
    render(
      <MemoryRouter>
        <MenuLancar aberto={false} onFechar={vi.fn()} />
      </MemoryRouter>,
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
