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

  it('deixa espaço embaixo (com a área segura do iPhone) para o + não cobrir a última opção', () => {
    renderMenu()

    expect(screen.getByRole('list')).toHaveClass('pb-[calc(78px+env(safe-area-inset-bottom))]')
  })

  it('tem o Fechar (o + girado) como último focável do diálogo', () => {
    const onFechar = renderMenu()

    const dialogo = screen.getByRole('dialog')
    const fechar = screen.getByRole('button', { name: 'Fechar' })
    expect(dialogo).toContainElement(fechar)
    const focaveis = dialogo.querySelectorAll('a, button')
    expect(focaveis[focaveis.length - 1]).toBe(fechar)

    fireEvent.click(fechar)
    expect(onFechar).toHaveBeenCalledTimes(1)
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
