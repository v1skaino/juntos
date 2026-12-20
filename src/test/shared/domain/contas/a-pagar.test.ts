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

  it('parcela paga via cartão fica paga pelo valor previsto, mas não soma no já pago', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [luz],
      pagamentos: [
        umPagamento({
          alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 },
          valor: 0,
          viaCartaoContaId: 'gerada',
          jurosMarcados: 500,
        }),
      ],
    })
    const { itens, jaPago, faltaPagar, pagas } = aPagarDoMes(dados, '2026-12', HOJE)
    expect(itens[0]).toMatchObject({ paga: true, valor: 24100 })
    expect(itens[0].tipo === 'parcela' && itens[0].estado.status).toBe('paga-via-cartao')
    // A compra gerada no cartão entra na fatura: somar aqui contaria duas vezes.
    expect(jaPago).toBe(0)
    expect(faltaPagar).toBe(0)
    expect(pagas).toBe(1)
  })

  it('Luz paga com o cartão: já pagos soma só a fatura paga (R$ 255, não R$ 455)', () => {
    // Luz R$ 200 vence 10/01, paga com o cartão em 02/01; o cartão fecha dia 3,
    // então a compra gerada cai na fatura de janeiro (com outra de R$ 55).
    const luzDeJaneiro = umaConta({
      id: 'luz',
      descricao: 'Luz',
      valorTotal: 20000,
      data: '2027-01-10',
    })
    const gerada = umaConta({
      id: 'gerada',
      descricao: 'Luz',
      valorTotal: 20000,
      data: '2027-01-02',
      cartaoId: 'cartao-1',
    })
    const outra = umaConta({
      id: 'outra',
      valorTotal: 5500,
      data: '2027-01-01',
      cartaoId: 'cartao-1',
    })
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [luzDeJaneiro, gerada, outra],
      pagamentos: [
        umPagamento({
          alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 },
          valor: 0,
          data: '2027-01-02',
          viaCartaoContaId: 'gerada',
        }),
        umPagamentoDeFatura({
          alvo: { tipo: 'fatura', cartaoId: 'cartao-1', mes: '2027-01' },
          valor: 25500,
          data: '2027-01-10',
        }),
      ],
    })
    const { itens, jaPago, pagas } = aPagarDoMes(dados, '2027-01', '2027-01-11')
    const luzNaLista = itens.find((i) => i.chave === 'parcela:luz:1')
    expect(luzNaLista?.tipo === 'parcela' && luzNaLista.estado.status).toBe('paga-via-cartao')
    expect(jaPago).toBe(25500)
    expect(pagas).toBe(2)
  })

  it('deixa de fora parcelas anteriores ao início do uso do app', () => {
    const parcelada = umaConta({
      id: 'carro',
      tipo: 'parcelada',
      valorTotal: 30000,
      parcelas: 3,
      jaPagas: 2,
      data: '2026-10-20',
    })
    const antiga = umaConta({ id: 'antiga', valorTotal: 5000, data: '2026-11-25' })
    const dados = dadosVazios({
      config: { saldoInicial: 0, dataInicio: '2026-12-01' },
      contas: [parcelada, antiga],
    })
    // Dezembro é a 3ª parcela (depois das 2 já pagas): entra.
    expect(aPagarDoMes(dados, '2026-12', HOJE).itens.map((i) => i.chave)).toEqual([
      'parcela:carro:3',
    ])
    // Novembro: parcela 2 já paga antes do app e conta vencida antes do início.
    expect(aPagarDoMes(dados, '2026-11', HOJE).itens).toEqual([])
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
