import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmarExclusao } from '@/shared/components/contas/confirmar-exclusao'

describe('ConfirmarExclusao', () => {
  it('fechada não mostra nada', () => {
    render(
      <ConfirmarExclusao
        aberto={false}
        texto="Apagar esta conta?"
        onConfirmar={vi.fn()}
        onCancelar={vi.fn()}
      />,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('mostra o texto e confirma ou cancela', () => {
    const onConfirmar = vi.fn()
    const onCancelar = vi.fn()
    render(
      <ConfirmarExclusao
        aberto
        texto="Apagar esta conta?"
        onConfirmar={onConfirmar}
        onCancelar={onCancelar}
      />,
    )

    expect(screen.getByText('Apagar esta conta?')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(onConfirmar).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onCancelar).toHaveBeenCalledTimes(1)
  })

  it('aceita título e rótulo do botão próprios (padrão: Confirmar exclusão / Apagar)', () => {
    const onConfirmar = vi.fn()
    render(
      <ConfirmarExclusao
        aberto
        titulo="Desmarcar pagamento"
        rotuloConfirmar="Desmarcar"
        texto="Desmarcar o pagamento desta fatura?"
        onConfirmar={onConfirmar}
        onCancelar={vi.fn()}
      />,
    )

    expect(screen.getByText('Desmarcar pagamento')).toBeInTheDocument()
    expect(screen.queryByText('Confirmar exclusão')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Apagar' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Desmarcar' }))
    expect(onConfirmar).toHaveBeenCalled()
  })
})
