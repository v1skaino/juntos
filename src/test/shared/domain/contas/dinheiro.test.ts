import { describe, expect, it } from 'vitest'
import { dividirEmParcelas, formatarReais } from '@/shared/domain/contas/dinheiro'

describe('dividirEmParcelas', () => {
  it('divide com o resto na primeira parcela', () => {
    expect(dividirEmParcelas(10000, 3)).toEqual([3334, 3333, 3333])
  })

  it('soma de volta ao total', () => {
    const parcelas = dividirEmParcelas(10000, 3)
    expect(parcelas.reduce((soma, valor) => soma + valor, 0)).toBe(10000)
  })

  it('divide exatamente quando não há resto', () => {
    expect(dividirEmParcelas(9000, 3)).toEqual([3000, 3000, 3000])
  })
})

describe('formatarReais', () => {
  it('formata um valor positivo com separador de milhar', () => {
    expect(formatarReais(123456)).toBe('R$ 1.234,56')
  })

  it('formata um valor negativo com o sinal de menos antes do R$', () => {
    expect(formatarReais(-5000)).toBe('− R$ 50,00')
  })
})
