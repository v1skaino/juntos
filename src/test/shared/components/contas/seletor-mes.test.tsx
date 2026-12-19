import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SeletorMes } from '@/shared/components/contas/seletor-mes'

vi.mock('@/shared/utils/hoje-local', () => ({
  hojeLocal: () => '2026-12-20',
}))

describe('SeletorMes', () => {
  it('mostra o nome do mês sem o ano quando é o ano de hoje', () => {
    render(<SeletorMes mes="2026-12" onChange={vi.fn()} />)
    expect(screen.getByText('Dezembro ▾')).toBeInTheDocument()
  })

  it('mostra o ano quando o mês não é do ano de hoje', () => {
    render(<SeletorMes mes="2025-06" onChange={vi.fn()} />)
    expect(screen.getByText('Junho 2025 ▾')).toBeInTheDocument()
  })

  it('anda de 2026-12 para 2027-01 e volta', () => {
    const onChange = vi.fn()
    const { rerender } = render(<SeletorMes mes="2026-12" onChange={onChange} />)

    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(onChange).toHaveBeenLastCalledWith('2027-01')

    rerender(<SeletorMes mes="2027-01" onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(onChange).toHaveBeenLastCalledWith('2026-12')
  })
})
