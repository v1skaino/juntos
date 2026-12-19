import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Folha } from '@/shared/components/contas/folha'

function Exemplo() {
  const [aberto, setAberto] = useState(false)
  return (
    <div>
      <button onClick={() => setAberto(true)}>Abrir</button>
      <Folha aberto={aberto} titulo="Teste" onFechar={() => setAberto(false)}>
        <button>Dentro</button>
      </Folha>
    </div>
  )
}

describe('Folha', () => {
  it('não mostra nada fechada', () => {
    render(
      <Folha aberto={false} onFechar={vi.fn()}>
        conteúdo
      </Folha>,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('aberta mostra o conteúdo com semântica de diálogo', () => {
    render(
      <Folha aberto titulo="Teste" onFechar={vi.fn()}>
        <p>conteúdo da folha</p>
      </Folha>,
    )
    const dialogo = screen.getByRole('dialog')
    expect(dialogo).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByText('conteúdo da folha')).toBeInTheDocument()
  })

  it('fecha com Esc e devolve o foco a quem abriu', () => {
    render(<Exemplo />)
    const abrir = screen.getByRole('button', { name: 'Abrir' })
    abrir.focus()
    fireEvent.click(abrir)

    expect(screen.getByRole('dialog')).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.activeElement).toBe(abrir)
  })

  it('porCima fica dentro do diálogo e entra no foco preso, como último focável', () => {
    render(
      <Folha aberto titulo="Teste" onFechar={vi.fn()} porCima={<button>Solto</button>}>
        <button>Dentro</button>
      </Folha>,
    )
    const dialogo = screen.getByRole('dialog')
    const dentro = screen.getByRole('button', { name: 'Dentro' })
    const solto = screen.getByRole('button', { name: 'Solto' })
    expect(dialogo).toContainElement(solto)
    expect(document.activeElement).toBe(dentro)

    solto.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(dentro)

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(solto)
  })

  it('clicar no fundo escurecido fecha', () => {
    const onFechar = vi.fn()
    render(
      <Folha aberto titulo="Teste" onFechar={onFechar}>
        <p>conteúdo</p>
      </Folha>,
    )
    fireEvent.click(screen.getByTestId('folha-fundo'))
    expect(onFechar).toHaveBeenCalledTimes(1)
  })
})
