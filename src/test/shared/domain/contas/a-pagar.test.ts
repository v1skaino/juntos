import { describe, expect, it } from 'vitest'
import { aPagarDoMes, diasEntre } from '@/shared/domain/contas/a-pagar'
import {
  dadosVazios,
  umaConta,
  umaEmpresa,
  umCartao,
  umPagamento,
  umPagamentoDeFatura,
} from '@/test/shared/domain/contas/dados-de-teste'

const HOJE = '2026-12-11'

const luz = umaConta({ id: 'luz', descricao: 'Luz', valorTotal: 24100, data: '2026-12-15' })
const aluguel = umaConta({
  id: 'aluguel',
  descricao: 'Aluguel',
  valorTotal: 180000,
  data: '2026-12-05',
})
const internet = umaConta({
  id: 'internet',
  descricao: 'Internet',
  valorTotal: 12000,
  data: '2026-12-08',
})
// No cartão (fecha 3, vence 10): compra de 01/12 cai na fatura de dezembro.
const compra = umaConta({
  id: 'compra',
  valorTotal: 50000,
  data: '2026-12-01',
  cartaoId: 'cartao-1',
})

describe('diasEntre', () => {
  it('conta os dias atravessando o mês e o ano', () => {
    expect(diasEntre('2026-12-11', '2026-12-15')).toBe(4)
    expect(diasEntre('2026-12-31', '2027-01-01')).toBe(1)
    expect(diasEntre('2026-12-11', '2026-12-10')).toBe(-1)
  })
})

describe('aPagarDoMes', () => {
  it('lista as parcelas fora do cartão e as faturas, em aberto por vencimento e pagas no fim', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [luz, aluguel, internet, compra],
      pagamentos: [
        umPagamento({
          id: 'pag-aluguel',
          alvo: { tipo: 'parcela', contaId: 'aluguel', indice: 1 },
          valor: 180000,
          data: '2026-12-04',
        }),
      ],
    })
    const { itens, faltaPagar, jaPago, pagas, total } = aPagarDoMes(dados, '2026-12', HOJE)
    expect(itens.map((i) => i.chave)).toEqual([
      'parcela:internet:1',
      'fatura:cartao-1:2026-12',
      'parcela:luz:1',
      'parcela:aluguel:1',
    ])
    expect(itens[0]).toMatchObject({ diasParaVencer: -3, paga: false })
    expect(itens[1]).toMatchObject({ tipo: 'fatura', valor: 50000 })
    expect(faltaPagar).toBe(12000 + 50000 + 24100)
    expect(jaPago).toBe(180000)
    expect(pagas).toBe(1)
    expect(total).toBe(4)
  })

  it('parcela paga vale o que foi pago e fatura paga o valor do pagamento', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [luz, compra],
      pagamentos: [
        umPagamento({ alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 }, valor: 25000 }),
        umPagamentoDeFatura({ valor: 51000 }),
      ],
    })
    const { jaPago, faltaPagar } = aPagarDoMes(dados, '2026-12', HOJE)
    expect(jaPago).toBe(25000 + 51000)
    expect(faltaPagar).toBe(0)
  })

  it('inclui o DAS e deixa de fora cartão sem nada lançado', () => {
    const dados = dadosVazios({ cartoes: [umCartao()], empresas: [umaEmpresa()] })
    const { itens } = aPagarDoMes(dados, '2026-12', HOJE)
    expect(itens.map((i) => i.chave)).toEqual(['parcela:das:emp-1:1'])
  })

  it('assinatura acima da média dos últimos meses traz a crítica', () => {
    const assinatura = umaConta({
      id: 'luz',
      descricao: 'Luz',
      tipo: 'assinatura',
      valorTotal: 18000,
      data: '2026-09-15',
    })
    const dados = dadosVazios({
      config: { saldoInicial: 0, dataInicio: '2026-09-01' },
      contas: [assinatura],
      excecoes: [
        {
          id: 'e1',
          criadoEm: '2026-12-01',
          criadoPor: 'lucas@x.com',
          contaId: 'luz',
          indice: 4,
          valor: 24100,
        },
      ],
    })
    const [item] = aPagarDoMes(dados, '2026-12', HOJE).itens
    expect(item).toMatchObject({ tipo: 'parcela', critica: { percentual: 34 } })
  })

  it('mês sem nada não tem itens e soma zero', () => {
    expect(aPagarDoMes(dadosVazios(), '2027-01', HOJE)).toEqual({
      itens: [],
      faltaPagar: 0,
      jaPago: 0,
      pagas: 0,
      total: 0,
    })
  })
})
