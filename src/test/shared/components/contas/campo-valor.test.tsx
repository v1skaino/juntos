import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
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

  it('resincroniza o texto quando o valor muda de fora', () => {
    const { rerender } = render(<CampoValor valor={1000} onChange={vi.fn()} rotulo="Valor" />)
    const campo = screen.getByLabelText('Valor') as HTMLInputElement
    expect(campo.value).toBe('10,00')

    rerender(<CampoValor valor={5000} onChange={vi.fn()} rotulo="Valor" />)
    expect(campo.value).toBe('50,00')
  })

  it('esvazia quando o pai limpa o valor (volta a null), inclusive depois de digitar', () => {
    function Pai() {
      const [valor, setValor] = useState<number | null>(null)
      return (
        <>
          <CampoValor valor={valor} onChange={setValor} rotulo="Valor" />
          <button type="button" onClick={() => setValor(null)}>
            Limpar
          </button>
        </>
      )
    }
    render(<Pai />)
    const campo = screen.getByLabelText('Valor') as HTMLInputElement

    fireEvent.change(campo, { target: { value: '12,50' } })
    expect(campo.value).toBe('12,50')

    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }))
    expect(campo.value).toBe('')

    // De fora com valor e depois null de novo (ex.: "Lançar outra").
    const { rerender } = render(<CampoValor valor={3000} onChange={vi.fn()} rotulo="Outro" />)
    const outro = screen.getByLabelText('Outro') as HTMLInputElement
    expect(outro.value).toBe('30,00')
    rerender(<CampoValor valor={null} onChange={vi.fn()} rotulo="Outro" />)
    expect(outro.value).toBe('')
  })

  it('não resincroniza enquanto o valor que mudou foi o que o próprio campo emitiu', () => {
    function Exemplo() {
      const [valor, setValor] = useState<number | null>(1000)
      return <CampoValor valor={valor} onChange={setValor} rotulo="Valor" />
    }
    render(<Exemplo />)
    const campo = screen.getByLabelText('Valor') as HTMLInputElement

    fireEvent.change(campo, { target: { value: '1500' } })
    // o `onChange` atualizou o estado do pai com o mesmo valor emitido por
    // aqui: o texto digitado não deve ser sobrescrito nem reformatado ainda.
    expect(campo.value).toBe('1500')
  })

  it('reformata o texto para o padrão ("1.500,00") ao perder o foco', () => {
    const onChange = vi.fn()
    render(<CampoValor valor={null} onChange={onChange} rotulo="Valor" />)
    const campo = screen.getByLabelText('Valor') as HTMLInputElement

    fireEvent.change(campo, { target: { value: '1500' } })
    fireEvent.blur(campo)

    expect(campo.value).toBe('1.500,00')
  })

  it('texto inválido no blur não é reformatado (continua como está)', () => {
    render(<CampoValor valor={null} onChange={vi.fn()} rotulo="Valor" />)
    const campo = screen.getByLabelText('Valor') as HTMLInputElement

    fireEvent.change(campo, { target: { value: 'abc' } })
    fireEvent.blur(campo)

    expect(campo.value).toBe('abc')
  })
})
