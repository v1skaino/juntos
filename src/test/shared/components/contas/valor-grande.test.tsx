import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ValorGrande } from '@/shared/components/contas/valor-grande'

describe('ValorGrande', () => {
  it('mostra o rótulo e o valor formatado em reais', () => {
    render(<ValorGrande rotulo="Falta pagar" valor={415200} />)

    expect(screen.getByText('Falta pagar')).toBeInTheDocument()
    expect(screen.getByText('R$ 4.152,00')).toBeInTheDocument()
  })

  it('valor negativo usa o sinal de menos', () => {
    render(<ValorGrande rotulo="Saldo do mês" valor={-5000} />)
    expect(screen.getByText('− R$ 50,00')).toBeInTheDocument()
  })

  it('com sinal, valor positivo ganha o "+" na frente', () => {
    render(<ValorGrande rotulo="Saldo do mês" valor={184000} sinal />)
    expect(screen.getByText('+ R$ 1.840,00')).toBeInTheDocument()
  })

  it('com sinal, valor negativo continua só com o sinal de menos (sem "+")', () => {
    render(<ValorGrande rotulo="Saldo do mês" valor={-5000} sinal />)
    expect(screen.getByText('− R$ 50,00')).toBeInTheDocument()
  })
})
