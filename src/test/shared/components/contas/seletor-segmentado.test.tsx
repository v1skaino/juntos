import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SeletorSegmentado } from '@/shared/components/contas/seletor-segmentado'

const OPCOES = [
  { valor: 'apagar', rotulo: 'A pagar' },
  { valor: 'entradas', rotulo: 'Entradas' },
  { valor: 'dividas', rotulo: 'Dívidas' },
] as const

describe('SeletorSegmentado', () => {
  it('marca o ativo com aria-pressed e troca ao tocar nas outras', () => {
    const onChange = vi.fn()
    render(<SeletorSegmentado opcoes={[...OPCOES]} valor="apagar" onChange={onChange} />)

    expect(screen.getByRole('button', { name: 'A pagar' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Entradas' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.getByRole('button', { name: 'Dívidas' })).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(screen.getByRole('button', { name: 'Entradas' }))
    expect(onChange).toHaveBeenCalledWith('entradas')
  })
})
