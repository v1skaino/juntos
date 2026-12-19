import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BarraDeLimite } from '@/shared/components/contas/barra-de-limite'

describe('BarraDeLimite', () => {
  it('mostra a proporção usada do limite', () => {
    render(<BarraDeLimite usado={376000} limite={800000} />)
    const barra = screen.getByRole('progressbar')
    expect(barra).toHaveAttribute('aria-valuenow', '47')
    expect(barra).toHaveAttribute('aria-valuemin', '0')
    expect(barra).toHaveAttribute('aria-valuemax', '100')
  })

  it('nunca passa de 100% mesmo estourando o limite', () => {
    render(<BarraDeLimite usado={900000} limite={800000} />)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
  })

  it('limite zero não quebra', () => {
    render(<BarraDeLimite usado={0} limite={0} />)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
  })
})
