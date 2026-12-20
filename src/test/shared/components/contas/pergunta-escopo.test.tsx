import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PerguntaEscopo } from '@/shared/components/contas/pergunta-escopo'

describe('PerguntaEscopo', () => {
  it('mostra o resumo do que mudou', () => {
    render(
      <PerguntaEscopo
        mudancas={['Valor: R$ 100,00 → R$ 200,00']}
        onEscolher={vi.fn()}
        onCancelar={vi.fn()}
      />,
    )
    expect(screen.getByText('Valor: R$ 100,00 → R$ 200,00')).toBeInTheDocument()
  })

  it('devolve "este", "proximos" e "todos" conforme a escolha', () => {
    const onEscolher = vi.fn()
    render(<PerguntaEscopo mudancas={[]} onEscolher={onEscolher} onCancelar={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Só este mês' }))
    expect(onEscolher).toHaveBeenLastCalledWith('este')

    fireEvent.click(screen.getByRole('button', { name: 'Este e os próximos' }))
    expect(onEscolher).toHaveBeenLastCalledWith('proximos')

    fireEvent.click(screen.getByRole('button', { name: 'Todos os meses' }))
    expect(onEscolher).toHaveBeenLastCalledWith('todos')
  })

  it('cancelar chama onCancelar', () => {
    const onCancelar = vi.fn()
    render(<PerguntaEscopo mudancas={[]} onEscolher={vi.fn()} onCancelar={onCancelar} />)

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onCancelar).toHaveBeenCalledTimes(1)
  })

  it('com escopos, oferece só esses (ex.: sem "Só este mês")', () => {
    const onEscolher = vi.fn()
    render(
      <PerguntaEscopo
        mudancas={[]}
        onEscolher={onEscolher}
        onCancelar={vi.fn()}
        escopos={['proximos', 'todos']}
      />,
    )

    expect(screen.queryByRole('button', { name: 'Só este mês' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Este e os próximos' }))
    expect(onEscolher).toHaveBeenCalledWith('proximos')
    expect(screen.getByRole('button', { name: 'Todos os meses' })).toBeInTheDocument()
  })
})
