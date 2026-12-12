import { describe, expect, it } from 'vitest'
import { dasDoAno, dasnPendentes, impostosDoAno, notasDoAno } from '@/shared/domain/contas/empresa'
import { ocorrenciasDoMes, PREFIXO_DAS } from '@/shared/domain/contas/ocorrencias'
import type { DadosContas, EntregaDasn, Mes, Pagamento } from '@/shared/domain/contas/types'
import {
  dadosVazios,
  umaEmpresa,
  umaEntrada,
  umPagamento,
} from '@/test/shared/domain/contas/dados-de-teste'

// Monta um pagamento que acerta a ocorrência do DAS no mês indicado,
// usando o próprio motor de ocorrências para achar contaId/indice certos.
function pagamentoDoDas(dados: DadosContas, mes: Mes, valor: number): Pagamento {
  const parcela = ocorrenciasDoMes(dados, mes).find((p) => p.contaId.startsWith(PREFIXO_DAS))
  if (!parcela) throw new Error(`sem DAS em ${mes}`)
  return umPagamento({
    alvo: { tipo: 'parcela', contaId: parcela.contaId, indice: parcela.indice },
    valor,
    data: `${mes}-25`,
  })
}

describe('notasDoAno', () => {
  it('notas somam por mês e no ano e calculam % do limite', () => {
    const empresa = umaEmpresa({ limiteAnual: 100000 })
    const dados = dadosVazios({
      empresas: [empresa],
      entradas: [
        umaEntrada({
          id: 'e1',
          empresaId: 'emp-1',
          numeroNota: '123',
          valor: 40000,
          data: '2026-12-05',
        }),
        umaEntrada({
          id: 'e2',
          empresaId: 'emp-1',
          numeroNota: '124',
          valor: 20000,
          data: '2026-01-10',
        }),
      ],
    })

    const resultado = notasDoAno(dados, 'emp-1', 2026)

    expect(resultado.porMes).toHaveLength(12)
    expect(resultado.porMes.find((m) => m.mes === '2026-12')?.valor).toBe(40000)
    expect(resultado.porMes.find((m) => m.mes === '2026-01')?.valor).toBe(20000)
    expect(resultado.porMes.find((m) => m.mes === '2026-02')?.valor).toBe(0)
    expect(resultado.total).toBe(60000)
    expect(resultado.media).toBe(5000)
    expect(resultado.percentualLimite).toBe(60)
  })

  it('entrada sem empresa não entra', () => {
    const dados = dadosVazios({
      empresas: [umaEmpresa()],
      entradas: [
        umaEntrada({
          id: 'e1',
          empresaId: 'emp-1',
          numeroNota: '1',
          valor: 10000,
          data: '2026-12-05',
        }),
        umaEntrada({ id: 'e2', valor: 99999, data: '2026-12-06' }),
      ],
    })

    const resultado = notasDoAno(dados, 'emp-1', 2026)

    expect(resultado.total).toBe(10000)
  })

  it('Recebi com empresa (sem número de nota) entra nas notas', () => {
    const dados = dadosVazios({
      empresas: [umaEmpresa()],
      entradas: [
        umaEntrada({
          id: 'e1',
          empresaId: 'emp-1',
          valor: 150000,
          data: '2026-12-05',
          recebimentoId: 'rec-1',
          mesRecebimento: '2026-12',
        }),
      ],
    })

    expect(notasDoAno(dados, 'emp-1', 2026).total).toBe(150000)
  })

  it('entrada de outra empresa não entra', () => {
    const dados = dadosVazios({
      empresas: [umaEmpresa()],
      entradas: [
        umaEntrada({
          id: 'e1',
          empresaId: 'outra-empresa',
          numeroNota: '1',
          valor: 10000,
          data: '2026-12-05',
        }),
      ],
    })

    expect(notasDoAno(dados, 'emp-1', 2026).total).toBe(0)
  })

  it('sem limite anual não calcula percentual', () => {
    const dados = dadosVazios({ empresas: [umaEmpresa()] })

    expect(notasDoAno(dados, 'emp-1', 2026).percentualLimite).toBeUndefined()
  })
})

describe('dasDoAno e impostosDoAno', () => {
  it('DAS pago com R$ 83,20 vira pago-com-juros e soma 320 de juros', () => {
    const empresa = umaEmpresa({ dasValor: 8000, dasDia: 20, dasDesde: '2026-01' })
    const base = dadosVazios({
      empresas: [empresa],
      config: { saldoInicial: 0, dataInicio: '2026-01-01' },
    })
    const pagamento = pagamentoDoDas(base, '2026-03', 8320)
    const dados = { ...base, pagamentos: [pagamento] }

    const meses = dasDoAno(dados, 'emp-1', 2026, '2026-12-01')
    expect(meses.find((m) => m.mes === '2026-03')?.status).toBe('pago-com-juros')

    const impostos = impostosDoAno(dados, 'emp-1', 2026, '2026-12-01')
    expect(impostos.juros).toBe(320)
    expect(impostos.pago).toBe(8000)
  })

  it('DAS desmarcado não conta como pago', () => {
    const empresa = umaEmpresa({ dasValor: 8000, dasDia: 20, dasDesde: '2026-01' })
    const base = dadosVazios({
      empresas: [empresa],
      config: { saldoInicial: 0, dataInicio: '2026-01-01' },
    })
    const pagamento = { ...pagamentoDoDas(base, '2026-03', 8000), apagadoEm: '2026-03-26' }
    const dados = { ...base, pagamentos: [pagamento] }

    expect(
      dasDoAno(dados, 'emp-1', 2026, '2026-12-01').find((m) => m.mes === '2026-03')?.status,
    ).toBe('vencido')
    expect(impostosDoAno(dados, 'emp-1', 2026, '2026-12-01')).toEqual({ pago: 0, juros: 0 })
  })

  it('desmarcar e pagar de novo vale só o pagamento mais novo (sem juros fantasma)', () => {
    const empresa = umaEmpresa({ dasValor: 8000, dasDia: 20, dasDesde: '2026-01' })
    const base = dadosVazios({
      empresas: [empresa],
      config: { saldoInicial: 0, dataInicio: '2026-01-01' },
    })
    const antigo = {
      ...pagamentoDoDas(base, '2026-03', 8000),
      id: 'pag-antigo',
      criadoEm: '2026-03-25',
      apagadoEm: '2026-03-26',
    }
    const novo = {
      ...pagamentoDoDas(base, '2026-03', 8000),
      id: 'pag-novo',
      criadoEm: '2026-03-26',
    }
    const dados = { ...base, pagamentos: [antigo, novo] }

    expect(
      dasDoAno(dados, 'emp-1', 2026, '2026-12-01').find((m) => m.mes === '2026-03')?.status,
    ).toBe('pago')
    expect(impostosDoAno(dados, 'emp-1', 2026, '2026-12-01')).toEqual({ pago: 8000, juros: 0 })
  })

  it('DAS pago com cartão conta como pago, com os juros marcados', () => {
    const empresa = umaEmpresa({ dasValor: 8000, dasDia: 20, dasDesde: '2026-01' })
    const base = dadosVazios({
      empresas: [empresa],
      config: { saldoInicial: 0, dataInicio: '2026-01-01' },
    })
    const semJuros = {
      ...pagamentoDoDas(base, '2026-03', 0),
      id: 'pag-cartao-1',
      viaCartaoContaId: 'compra-cartao-1',
      jurosMarcados: 0,
    }
    const comJuros = {
      ...pagamentoDoDas(base, '2026-04', 0),
      id: 'pag-cartao-2',
      viaCartaoContaId: 'compra-cartao-2',
      jurosMarcados: 500,
    }
    const dados = { ...base, pagamentos: [semJuros, comJuros] }

    const meses = dasDoAno(dados, 'emp-1', 2026, '2026-12-01')
    expect(meses.find((m) => m.mes === '2026-03')?.status).toBe('pago')
    expect(meses.find((m) => m.mes === '2026-04')?.status).toBe('pago-com-juros')
    expect(impostosDoAno(dados, 'emp-1', 2026, '2026-12-01')).toEqual({ pago: 16000, juros: 500 })
  })

  it('DAS pago no valor exato vira pago, sem juros', () => {
    const empresa = umaEmpresa({ dasValor: 8000, dasDia: 20, dasDesde: '2026-01' })
    const base = dadosVazios({
      empresas: [empresa],
      config: { saldoInicial: 0, dataInicio: '2026-01-01' },
    })
    const pagamento = pagamentoDoDas(base, '2026-03', 8000)
    const dados = { ...base, pagamentos: [pagamento] }

    expect(
      dasDoAno(dados, 'emp-1', 2026, '2026-12-01').find((m) => m.mes === '2026-03')?.status,
    ).toBe('pago')

    const impostos = impostosDoAno(dados, 'emp-1', 2026, '2026-12-01')
    expect(impostos.pago).toBe(8000)
    expect(impostos.juros).toBe(0)
  })

  it('DAS pago a menos soma só o valor pago', () => {
    const empresa = umaEmpresa({ dasValor: 8000, dasDia: 20, dasDesde: '2026-01' })
    const base = dadosVazios({
      empresas: [empresa],
      config: { saldoInicial: 0, dataInicio: '2026-01-01' },
    })
    const pagamento = pagamentoDoDas(base, '2026-03', 1000)
    const dados = { ...base, pagamentos: [pagamento] }

    expect(
      dasDoAno(dados, 'emp-1', 2026, '2026-12-01').find((m) => m.mes === '2026-03')?.status,
    ).toBe('pago')

    const impostos = impostosDoAno(dados, 'emp-1', 2026, '2026-12-01')
    expect(impostos.pago).toBe(1000)
    expect(impostos.juros).toBe(0)
  })

  it('DAS do mês atual antes do dia 20 é aberto e depois é vencido', () => {
    const empresa = umaEmpresa({ dasValor: 8000, dasDia: 20, dasDesde: '2026-01' })
    const dados = dadosVazios({
      empresas: [empresa],
      config: { saldoInicial: 0, dataInicio: '2026-01-01' },
    })

    expect(
      dasDoAno(dados, 'emp-1', 2026, '2026-12-12').find((m) => m.mes === '2026-12')?.status,
    ).toBe('aberto')
    expect(
      dasDoAno(dados, 'emp-1', 2026, '2026-12-25').find((m) => m.mes === '2026-12')?.status,
    ).toBe('vencido')
  })

  it('meses depois do mês de hoje ficam futuro', () => {
    const empresa = umaEmpresa({ dasValor: 8000, dasDia: 20, dasDesde: '2026-01' })
    const dados = dadosVazios({
      empresas: [empresa],
      config: { saldoInicial: 0, dataInicio: '2026-01-01' },
    })

    expect(
      dasDoAno(dados, 'emp-1', 2026, '2026-06-01').find((m) => m.mes === '2026-12')?.status,
    ).toBe('futuro')
  })

  it('meses antes de a empresa existir ficam antes-da-empresa', () => {
    const empresa = umaEmpresa({ dasValor: 8000, dasDia: 20, dasDesde: '2026-06' })
    const dados = dadosVazios({
      empresas: [empresa],
      config: { saldoInicial: 0, dataInicio: '2026-01-01' },
    })

    expect(
      dasDoAno(dados, 'emp-1', 2026, '2026-12-01').find((m) => m.mes === '2026-03')?.status,
    ).toBe('antes-da-empresa')
  })

  it('meses antes de config.dataInicio ficam antes-da-empresa', () => {
    const empresa = umaEmpresa({ dasValor: 8000, dasDia: 20, dasDesde: '2026-01' })
    const dados = dadosVazios({
      empresas: [empresa],
      config: { saldoInicial: 0, dataInicio: '2026-06-01' },
    })

    expect(
      dasDoAno(dados, 'emp-1', 2026, '2026-12-01').find((m) => m.mes === '2026-03')?.status,
    ).toBe('antes-da-empresa')
  })
})

describe('dasnPendentes', () => {
  it('DASN 2026 pendente a partir de 2027-01-01 até ser marcada', () => {
    const empresa = umaEmpresa({ dasDesde: '2026-01' })
    const dados = dadosVazios({ empresas: [empresa] })

    expect(dasnPendentes(dados, '2026-12-31')).toEqual([])
    expect(dasnPendentes(dados, '2027-01-01')).toEqual([{ empresaId: 'emp-1', ano: 2026 }])

    const entrega: EntregaDasn = {
      id: 'entrega-1',
      criadoEm: '2027-02-01',
      criadoPor: 'lucas@x.com',
      empresaId: 'emp-1',
      ano: 2026,
      entregueEm: '2027-02-01',
    }
    const dadosEntregue = dadosVazios({ empresas: [empresa], entregasDasn: [entrega] })
    expect(dasnPendentes(dadosEntregue, '2027-03-01')).toEqual([])
  })

  it('não cobra DASN de ano antes de a empresa existir', () => {
    const empresa = umaEmpresa({ dasDesde: '2027-03' })
    const dados = dadosVazios({ empresas: [empresa] })

    expect(dasnPendentes(dados, '2027-06-01')).toEqual([])
  })

  it('DASN de dois anos sem entrega aparecem as duas', () => {
    const empresa = umaEmpresa({ dasDesde: '2025-01' })
    const dados = dadosVazios({
      empresas: [empresa],
      config: { saldoInicial: 0, dataInicio: '2025-01-01' },
    })

    expect(dasnPendentes(dados, '2027-03-01')).toEqual([
      { empresaId: 'emp-1', ano: 2025 },
      { empresaId: 'emp-1', ano: 2026 },
    ])
  })
})
