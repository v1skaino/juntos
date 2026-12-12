import { describe, expect, it } from 'vitest'
import {
  datasDaFatura,
  faturaDaCompra,
  faturaSeguinte,
} from '@/shared/domain/contas/fatura-calendario'
import type { Cartao } from '@/shared/domain/contas/types'

type CartaoFechamentoVencimento = Pick<Cartao, 'diaFechamento' | 'diaVencimento'>

const fecha3Vence10: CartaoFechamentoVencimento = { diaFechamento: 3, diaVencimento: 10 }
const fecha25Vence5: CartaoFechamentoVencimento = { diaFechamento: 25, diaVencimento: 5 }
const fecha31Vence8: CartaoFechamentoVencimento = { diaFechamento: 31, diaVencimento: 8 }

describe('faturaDaCompra', () => {
  it('compra antes do fechamento cai na fatura que fecha nesse ciclo', () => {
    expect(faturaDaCompra('2026-12-02', fecha3Vence10)).toEqual({
      mes: '2026-12',
      fechamento: '2026-12-03',
      vencimento: '2026-12-10',
    })
  })

  it('compra no dia do fechamento cai na fatura seguinte', () => {
    const resultado = faturaDaCompra('2026-12-03', fecha3Vence10)
    expect(resultado.mes).toBe('2027-01')
  })

  it('compra depois do fechamento cai na fatura seguinte', () => {
    const resultado = faturaDaCompra('2026-12-11', fecha3Vence10)
    expect(resultado.mes).toBe('2027-01')
    expect(resultado.vencimento).toBe('2027-01-10')
  })

  it('vencimento depois do fechamento no mesmo mês de calendário (fecha 25, vence 5) cai no mês seguinte', () => {
    const resultado = faturaDaCompra('2026-12-20', fecha25Vence5)
    expect(resultado.fechamento).toBe('2026-12-25')
    expect(resultado.vencimento).toBe('2027-01-05')
    expect(resultado.mes).toBe('2027-01')
  })

  it('compra no dia do fechamento (fecha 25, vence 5) cai dois meses depois', () => {
    const resultado = faturaDaCompra('2026-12-25', fecha25Vence5)
    expect(resultado.mes).toBe('2027-02')
  })

  it('fechamento clampado ao fim de fevereiro (fecha 31, vence 8)', () => {
    const resultado = faturaDaCompra('2027-02-15', fecha31Vence8)
    expect(resultado.fechamento).toBe('2027-02-28')
    expect(resultado.vencimento).toBe('2027-03-08')
  })
})

describe('datasDaFatura', () => {
  it('devolve as datas da fatura cujo vencimento cai no mês informado (fecha 25, vence 5)', () => {
    expect(datasDaFatura('2027-01', fecha25Vence5)).toEqual({
      fechamento: '2026-12-25',
      vencimento: '2027-01-05',
    })
  })

  it('é o inverso de faturaDaCompra (fecha 3, vence 10)', () => {
    const { mes, fechamento, vencimento } = faturaDaCompra('2026-12-02', fecha3Vence10)
    expect(datasDaFatura(mes, fecha3Vence10)).toEqual({ fechamento, vencimento })
  })
})

describe('faturaSeguinte', () => {
  it('avança n meses a partir do mês da fatura', () => {
    expect(faturaSeguinte('2026-12', 1)).toBe('2027-01')
  })

  it('aceita n negativo para voltar meses', () => {
    expect(faturaSeguinte('2027-01', -1)).toBe('2026-12')
  })

  it('n igual a zero devolve o mesmo mês', () => {
    expect(faturaSeguinte('2026-12', 0)).toBe('2026-12')
  })
})
