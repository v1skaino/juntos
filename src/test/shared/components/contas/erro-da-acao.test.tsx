import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'

describe('ErroDaAcao', () => {
  it('sem erro não mostra nada', () => {
    const { container } = render(<ErroDaAcao erro={null} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('com erro mostra o texto em role="alert"', () => {
    render(<ErroDaAcao erro="Essa conta já está paga." />)
    const alerta = screen.getByRole('alert')
    expect(alerta).toHaveTextContent('Essa conta já está paga.')
    expect(alerta.className).toContain('text-vencida')
  })
})
