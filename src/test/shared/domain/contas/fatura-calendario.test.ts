import { describe, expect, it } from 'vitest'
import {
  dataDeCompraDaFatura,
  datasDaFatura,
  faturaDaCompra,
  faturaSeguinte,
} from '@/shared/domain/contas/fatura-calendario'
import { diaAjustado } from '@/shared/domain/contas/datas'
import type { Cartao, Data, Mes } from '@/shared/domain/contas/types'

type CartaoFechamentoVencimento = Pick<Cartao, 'diaFechamento' | 'diaVencimento'>

const fecha3Vence10: CartaoFechamentoVencimento = { diaFechamento: 3, diaVencimento: 10 }
const fecha25Vence5: CartaoFechamentoVencimento = { diaFechamento: 25, diaVencimento: 5 }
const fecha31Vence8: CartaoFechamentoVencimento = { diaFechamento: 31, diaVencimento: 8 }
const fecha30Vence31: CartaoFechamentoVencimento = { diaFechamento: 30, diaVencimento: 31 }
const fecha10Vence10: CartaoFechamentoVencimento = { diaFechamento: 10, diaVencimento: 10 }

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

  it('fecha 30, vence 31: abril e maio caem em faturas diferentes (sem colisão no clamping)', () => {
    const abril = faturaDaCompra('2026-04-15', fecha30Vence31)
    expect(abril).toEqual({
      mes: '2026-04',
      fechamento: '2026-04-30',
      vencimento: '2026-04-30',
    })

    const maio = faturaDaCompra('2026-05-15', fecha30Vence31)
    expect(maio).toEqual({
      mes: '2026-05',
      fechamento: '2026-05-30',
      vencimento: '2026-05-31',
    })

    expect(abril.mes).not.toBe(maio.mes)
  })

  it('fecha 10, vence 10 (vencimento ≤ fechamento): vence no mês seguinte ao fechamento', () => {
    const resultado = faturaDaCompra('2026-06-05', fecha10Vence10)
    expect(resultado.fechamento).toBe('2026-06-10')
    expect(resultado.vencimento).toBe('2026-07-10')
    expect(resultado.mes).toBe('2026-07')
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

function pad(numero: number): string {
  return String(numero).padStart(2, '0')
}

function mesesDoIntervalo(anoInicio: number, anoFim: number): Mes[] {
  const meses: Mes[] = []
  for (let ano = anoInicio; ano <= anoFim; ano++) {
    for (let mes = 1; mes <= 12; mes++) {
      meses.push(`${ano}-${pad(mes)}`)
    }
  }
  return meses
}

// Compra um dia antes do fechamento daquele mês: garante que ela cai no
// ciclo que fecha em `mes` (independente de clamping).
function compraUmDiaAntesDoFechamento(mes: Mes, diaFechamento: number): Data {
  const [anoTexto, mesTexto] = mes.split('-')
  const fechamento = diaAjustado(Number(anoTexto), Number(mesTexto), diaFechamento)
  const diaFechamentoReal = Number(fechamento.slice(8, 10))
  return `${anoTexto}-${mesTexto}-${pad(diaFechamentoReal - 1)}`
}

const configsIdaEVolta: CartaoFechamentoVencimento[] = [
  fecha3Vence10,
  fecha25Vence5,
  fecha31Vence8,
  fecha30Vence31,
  fecha10Vence10,
  { diaFechamento: 28, diaVencimento: 1 },
]

const mesesIdaEVolta = mesesDoIntervalo(2026, 2028)

describe('faturaDaCompra / datasDaFatura — ida e volta', () => {
  for (const cartao of configsIdaEVolta) {
    for (const mes of mesesIdaEVolta) {
      it(`fecha ${cartao.diaFechamento}/vence ${cartao.diaVencimento}: ${mes} é reversível`, () => {
        const compra = compraUmDiaAntesDoFechamento(mes, cartao.diaFechamento)
        const ida = faturaDaCompra(compra, cartao)
        const volta = datasDaFatura(ida.mes, cartao)
        expect(volta).toEqual({ fechamento: ida.fechamento, vencimento: ida.vencimento })
      })
    }
  }
})

describe('faturaDaCompra — sem colisão entre fechamentos consecutivos', () => {
  for (const cartao of configsIdaEVolta) {
    for (let i = 0; i < mesesIdaEVolta.length - 1; i++) {
      const mesAtual = mesesIdaEVolta[i]
      const mesSeguinte = mesesIdaEVolta[i + 1]
      it(`fecha ${cartao.diaFechamento}/vence ${cartao.diaVencimento}: fechamentos de ${mesAtual} e ${mesSeguinte} caem em faturas diferentes`, () => {
        const compraAtual = compraUmDiaAntesDoFechamento(mesAtual, cartao.diaFechamento)
        const compraSeguinte = compraUmDiaAntesDoFechamento(mesSeguinte, cartao.diaFechamento)
        const faturaAtual = faturaDaCompra(compraAtual, cartao)
        const faturaDaVizinha = faturaDaCompra(compraSeguinte, cartao)
        expect(faturaAtual.mes).not.toBe(faturaDaVizinha.mes)
      })
    }
  }
})

describe('dataDeCompraDaFatura', () => {
  it('é a véspera do fechamento e cai exatamente na fatura pedida', () => {
    expect(dataDeCompraDaFatura('2027-03', fecha3Vence10)).toBe('2027-03-02')
    expect(faturaDaCompra('2027-03-02', fecha3Vence10).mes).toBe('2027-03')
  })

  it('fechamento no dia 1 volta para o último dia do mês anterior', () => {
    const fecha1Vence8 = { diaFechamento: 1, diaVencimento: 8 }
    expect(dataDeCompraDaFatura('2027-03', fecha1Vence8)).toBe('2027-02-28')
    expect(faturaDaCompra('2027-02-28', fecha1Vence8).mes).toBe('2027-03')
  })

  it('cartão que vence no mês seguinte ao fechamento (fecha 25, vence 5)', () => {
    const fecha25Vence5 = { diaFechamento: 25, diaVencimento: 5 }
    expect(dataDeCompraDaFatura('2027-01', fecha25Vence5)).toBe('2026-12-24')
    expect(faturaDaCompra('2026-12-24', fecha25Vence5).mes).toBe('2027-01')
  })
})
