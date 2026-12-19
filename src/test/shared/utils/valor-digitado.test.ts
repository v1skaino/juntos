import { describe, expect, it } from 'vitest'
import { escreverValor, lerValorDigitado } from '@/shared/utils/valor-digitado'

describe('lerValorDigitado', () => {
  it.each([
    ['1.234,56', 123456],
    ['1234,5', 123450],
    ['R$ 50', 5000],
    ['0,07', 7],
    ['', null],
    ['abc', null],
  ])('%s -> %s', (texto, esperado) => {
    expect(lerValorDigitado(texto)).toBe(esperado)
  })
})

describe('escreverValor', () => {
  it('formata centavos como "1.234,56"', () => {
    expect(escreverValor(123456)).toBe('1.234,56')
  })

  it('formata valores pequenos com duas casas', () => {
    expect(escreverValor(7)).toBe('0,07')
  })
})
