import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { BarraNavegacao } from '@/shared/components/app-layout/barra-navegacao'

function OndeEstou() {
  const { pathname } = useLocation()
  return <p data-testid="rota">{pathname}</p>
}

// Troca de rota sem passar pela barra (ex.: voltar do navegador).
function NavegarPorFora() {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate('/contas')}>
      Navegar por fora
    </button>
  )
}

function renderBarra(rota = '/resumo') {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <Routes>
        <Route path="*" element={<OndeEstou />} />
      </Routes>
      <NavegarPorFora />
      <BarraNavegacao />
    </MemoryRouter>,
  )
}

describe('BarraNavegacao', () => {
  it('a barra tem Resumo, Contas, Cartões e Ajustes e o + no meio', () => {
    renderBarra()

    const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
    const links = within(nav).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([
      'Resumo',
      'Contas',
      'Cartões',
      'Ajustes',
    ])
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/resumo',
      '/contas',
      '/cartoes',
      '/ajustes',
    ])

    // o "+" fica entre Contas e Cartões
    const mais = within(nav).getByRole('button', { name: 'Lançar' })
    expect(links[1].compareDocumentPosition(mais) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(mais.compareDocumentPosition(links[2]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('a aba da rota atual fica marcada, inclusive nas telas de dentro dela', () => {
    renderBarra('/contas/abc')

    expect(screen.getByRole('link', { name: 'Contas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Resumo' })).not.toHaveAttribute('aria-current')
  })

  it('nas dívidas (/dividas/*) a aba Contas fica marcada', () => {
    renderBarra('/dividas/p-pai%3Adevemos%3Alucas%40x.com')
    expect(screen.getByRole('link', { name: 'Contas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Resumo' })).not.toHaveAttribute('aria-current')
  })

  it('tocar no + abre O que você quer lançar? com as 5 opções e o + vira fechar', () => {
    renderBarra()

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lançar' })).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))

    const folha = screen.getByRole('dialog', { name: 'O que você quer lançar?' })
    expect(within(folha).getAllByRole('link')).toHaveLength(5)
    // o "+" girado vira "Fechar", dentro do diálogo
    const fechar = within(folha).getByRole('button', { name: 'Fechar' })
    expect(fechar).toHaveClass('rotate-45')
    expect(screen.queryByRole('button', { name: 'Lançar' })).not.toBeInTheDocument()

    fireEvent.click(fechar)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lançar' })).toBeInTheDocument()
  })

  it('com o menu aberto, o Tab chega no Fechar (dentro do foco preso)', () => {
    renderBarra()
    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))

    const folha = screen.getByRole('dialog')
    const links = within(folha).getAllByRole('link')
    const ultimo = links[links.length - 1]
    expect(document.activeElement).toBe(links[0])

    ultimo.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    // o navegador faria o Tab normal até o próximo focável; conferimos que o
    // Fechar é o próximo e o último do diálogo
    const fechar = within(folha).getByRole('button', { name: 'Fechar' })
    expect(ultimo.compareDocumentPosition(fechar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    fechar.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(links[0])

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(fechar)
  })

  it('o menu fecha quando a rota muda por fora', () => {
    renderBarra()
    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Navegar por fora', hidden: true }))

    expect(screen.getByTestId('rota')).toHaveTextContent('/contas')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('Esc e toque fora fecham o menu do +', () => {
    renderBarra()

    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    fireEvent.click(screen.getByTestId('folha-fundo'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('escolher uma opção leva à rota /lancar/* e a barra some', () => {
    renderBarra()

    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    fireEvent.click(screen.getByRole('link', { name: /Entrada/ }))

    expect(screen.getByTestId('rota')).toHaveTextContent('/lancar/entrada')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it.each(['/lancar/conta', '/lancar/cartao', '/lancar/divida'])('a barra some em %s', (rota) => {
    renderBarra(rota)

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Lançar' })).not.toBeInTheDocument()
  })
})
