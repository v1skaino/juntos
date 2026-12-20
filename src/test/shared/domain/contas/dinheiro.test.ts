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

  it('uma parcela só é o total', () => {
    expect(dividirEmParcelas(12345, 1)).toEqual([12345])
  })

  it('mais parcelas que centavos: o centavo que sobra vai na primeira, o resto fica zero', () => {
    expect(dividirEmParcelas(2, 4)).toEqual([2, 0, 0, 0])
  })
})

describe('formatarReais', () => {
  it('formata um valor positivo com separador de milhar', () => {
    expect(formatarReais(123456)).toBe('R$ 1.234,56')
  })

  it('zero vira R$ 0,00 (sem sinal)', () => {
    expect(formatarReais(0)).toBe('R$ 0,00')
  })

  it('valor grande mantém os separadores de milhar', () => {
    expect(formatarReais(123456789012)).toBe('R$ 1.234.567.890,12')
  })

  it('formata um valor negativo com o sinal de menos antes do R$', () => {
    expect(formatarReais(-5000)).toBe('− R$ 50,00')
  })
})
