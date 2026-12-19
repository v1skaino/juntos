import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CampoValor } from '@/shared/components/contas/campo-valor'

describe('CampoValor', () => {
  it('mostra o valor formatado e devolve centavos ao digitar', () => {
    const onChange = vi.fn()
    render(<CampoValor valor={123456} onChange={onChange} rotulo="Valor" />)

    const campo = screen.getByLabelText('Valor') as HTMLInputElement
    expect(campo.value).toBe('1.234,56')
    expect(campo).toHaveAttribute('inputMode', 'decimal')

    fireEvent.change(campo, { target: { value: '50,00' } })
    expect(onChange).toHaveBeenCalledWith(5000)
  })

  it('texto inválido devolve null', () => {
    const onChange = vi.fn()
    render(<CampoValor valor={null} onChange={onChange} rotulo="Valor" />)

    const campo = screen.getByLabelText('Valor')
    fireEvent.change(campo, { target: { value: 'abc' } })
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it('apagar tudo devolve null', () => {
    const onChange = vi.fn()
    render(<CampoValor valor={5000} onChange={onChange} rotulo="Valor" />)

    const campo = screen.getByLabelText('Valor')
    fireEvent.change(campo, { target: { value: '' } })
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it('sem valor inicial começa vazio', () => {
    render(<CampoValor valor={null} onChange={vi.fn()} rotulo="Valor" />)
    const campo = screen.getByLabelText('Valor') as HTMLInputElement
    expect(campo.value).toBe('')
  })

  it('versão grande usa o texto maior das ondas', () => {
    render(<CampoValor valor={300000} onChange={vi.fn()} rotulo="Valor" grande />)
    const campo = screen.getByLabelText('Valor')
    expect(campo.className).toContain('text-[38px]')
  })
})
