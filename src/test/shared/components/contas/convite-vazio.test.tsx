import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ConviteVazio } from '@/shared/components/contas/convite-vazio'

describe('ConviteVazio', () => {
  it('mostra o texto e o botão de lançar', () => {
    const onLancar = vi.fn()
    render(
      <ConviteVazio
        texto="Nada por aqui ainda."
        rotuloBotao="Lançar a primeira conta"
        onLancar={onLancar}
      />,
    )

    expect(screen.getByText('Nada por aqui ainda.')).toBeInTheDocument()
    const botao = screen.getByRole('button', { name: 'Lançar a primeira conta' })
    fireEvent.click(botao)
    expect(onLancar).toHaveBeenCalledTimes(1)
  })
})
