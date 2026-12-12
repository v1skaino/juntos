import { describe, expect, it } from 'vitest'
import { colunaLetra, rangeDe } from '@/shared/service/contas/range'

describe('rangeDe', () => {
  it('cerca o nome da aba com aspas simples', () => {
    expect(rangeDe('Cartões')).toBe("'Cartões'")
  })

  it('aceita um nome de aba com espaço', () => {
    expect(rangeDe('Exceções de parcela')).toBe("'Exceções de parcela'")
  })

  it('acrescenta a referência A1 quando informada', () => {
    expect(rangeDe('Exceções de parcela', 'A2:F2')).toBe("'Exceções de parcela'!A2:F2")
  })

  it('escapa aspas simples no nome dobrando-as', () => {
    expect(rangeDe("O'Brien")).toBe("'O''Brien'")
  })
})

describe('colunaLetra', () => {
  it('converte índices 0-based nas primeiras letras', () => {
    expect(colunaLetra(0)).toBe('A')
    expect(colunaLetra(1)).toBe('B')
    expect(colunaLetra(25)).toBe('Z')
  })

  it('converte índices acima de 25 em letras duplas', () => {
    expect(colunaLetra(26)).toBe('AA')
    expect(colunaLetra(27)).toBe('AB')
  })
})
