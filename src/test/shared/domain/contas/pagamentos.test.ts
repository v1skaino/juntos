import { describe, expect, it } from 'vitest'
import type { Agora } from '@/shared/domain/contas/editar-regra'
import {
  desmarcarPagamento,
  estadoDaParcela,
  jurosEDesconto,
  planoPagarComCartao,
} from '@/shared/domain/contas/pagamentos'
import type { Parcela } from '@/shared/domain/contas/ocorrencias'
import {
  dadosVazios,
  umaConta,
  umCartao,
  umPagamento,
  umPagamentoDeFatura,
} from '@/test/shared/domain/contas/dados-de-teste'

function agora(): Agora {
  let n = 0
  return {
    id: () => `novo-${++n}`,
    hoje: '2026-12-12',
    quem: 'yasmin@x.com',
  }
}

const parcela: Parcela = {
  contaId: 'conta-1',
  indice: 1,
  total: 1,
  valor: 24100,
  vencimento: '2026-12-11',
  mesCompetencia: '2026-12',
  anteriorAoInicio: false,
}

describe('jurosEDesconto', () => {
  it('pagou R$ 250 numa conta de R$ 241 → juros 900', () => {
    expect(jurosEDesconto(24100, 25000)).toEqual({ juros: 900, desconto: 0 })
  })

  it('pagou R$ 230 numa conta de R$ 241 → desconto 1100', () => {
    expect(jurosEDesconto(24100, 23000)).toEqual({ juros: 0, desconto: 1100 })
  })

  it('pagou exatamente o previsto → sem juros nem desconto', () => {
    expect(jurosEDesconto(24100, 24100)).toEqual({ juros: 0, desconto: 0 })
  })
})

describe('estadoDaParcela', () => {
  it('conta sem pagamento depois do vencimento fica vencida', () => {
    const dados = dadosVazios()
    const estado = estadoDaParcela(parcela, dados, '2026-12-12')
    expect(estado.status).toBe('vencida')
    expect(estado.juros).toBe(0)
    expect(estado.desconto).toBe(0)
  })

  it('conta sem pagamento antes do vencimento fica aberta', () => {
    const dados = dadosVazios()
    const estado = estadoDaParcela(parcela, dados, '2026-12-01')
    expect(estado.status).toBe('aberta')
  })

  it('paga com juros registra o pagamento e os juros', () => {
    const dados = dadosVazios({ pagamentos: [umPagamento({ valor: 25000 })] })
    const estado = estadoDaParcela(parcela, dados, '2026-12-12')
    expect(estado.status).toBe('paga')
    expect(estado.juros).toBe(900)
    expect(estado.desconto).toBe(0)
    expect(estado.pagamento?.id).toBe('pag-1')
  })

  it('parcela paga via cartão tem status paga-via-cartao', () => {
    const dados = dadosVazios({
      pagamentos: [
        umPagamento({ valor: 0, viaCartaoContaId: 'conta-cartao-1', jurosMarcados: 8000 }),
      ],
    })
    const estado = estadoDaParcela(parcela, dados, '2026-12-12')
    expect(estado.status).toBe('paga-via-cartao')
    expect(estado.juros).toBe(8000)
    expect(estado.desconto).toBe(0)
    expect(estado.pagamento?.viaCartaoContaId).toBe('conta-cartao-1')
  })

  it('parcela de cartão segue o status da fatura', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      pagamentos: [umPagamentoDeFatura({ valor: 0 })],
    })
    const parcelaDoCartao: Parcela = {
      ...parcela,
      cartaoId: 'cartao-1',
      mesFatura: '2026-12',
    }
    const estado = estadoDaParcela(parcelaDoCartao, dados, '2026-12-01')
    expect(estado.status).toBe('paga')
  })

  it('se tem mais de um pagamento ativo na mesma parcela, usa o mais novo', () => {
    const dados = dadosVazios({
      pagamentos: [
        umPagamento({ id: 'pag-velho', valor: 24100, criadoEm: '2026-12-11' }),
        umPagamento({ id: 'pag-novo', valor: 25000, criadoEm: '2026-12-12' }),
      ],
    })
    const estado = estadoDaParcela(parcela, dados, '2026-12-12')
    expect(estado.pagamento?.id).toBe('pag-novo')
    expect(estado.juros).toBe(900)
  })
})

describe('planoPagarComCartao', () => {
  const parcelaArmario: Parcela = {
    contaId: 'conta-1',
    indice: 1,
    total: 1,
    valor: 100000,
    vencimento: '2026-12-11',
    mesCompetencia: '2026-12',
    anteriorAoInicio: false,
  }

  it('pagar armário de R$ 1.000 com cartão em 3x total R$ 1.080 gera compra de 108000 em 3 parcelas de 36000 e juros 8000', () => {
    const conta = umaConta({ descricao: 'Armário', valorTotal: 100000 })
    const plano = planoPagarComCartao(
      parcelaArmario,
      conta,
      { cartaoId: 'cartao-1', vezes: 3, totalNoCartao: 108000, data: '2026-12-12' },
      agora(),
    )

    expect(plano.juros).toBe(8000)
    expect(plano.conta).toMatchObject({
      descricao: 'Armário (pago com cartão)',
      valorTotal: 108000,
      parcelas: 3,
      cartaoId: 'cartao-1',
      categoriaId: conta.categoriaId,
      dono: conta.dono,
      data: '2026-12-12',
    })
    expect(plano.pagamento).toMatchObject({
      alvo: { tipo: 'parcela', contaId: 'conta-1', indice: 1 },
      valor: 0,
      viaCartaoContaId: plano.conta.id,
      jurosMarcados: 8000,
    })
  })

  it('total igual ao valor não gera juros', () => {
    const conta = umaConta({ descricao: 'Armário', valorTotal: 100000 })
    const plano = planoPagarComCartao(
      parcelaArmario,
      conta,
      { cartaoId: 'cartao-1', vezes: 1, totalNoCartao: 100000, data: '2026-12-12' },
      agora(),
    )
    expect(plano.juros).toBe(0)
    expect(plano.pagamento.jurosMarcados).toBe(0)
  })
})

describe('desmarcarPagamento', () => {
  it('desmarcar pagamento via cartão apaga a compra gerada', () => {
    const dados = dadosVazios({
      pagamentos: [umPagamento({ id: 'pag-1', viaCartaoContaId: 'conta-cartao-1' })],
    })
    const plano = desmarcarPagamento(dados, 'pag-1', agora())
    expect(plano).toEqual({
      atualizar: [
        { aba: 'pagamentos', id: 'pag-1', campos: { apagadoEm: '2026-12-12' } },
        { aba: 'contas', id: 'conta-cartao-1', campos: { apagadoEm: '2026-12-12' } },
      ],
    })
  })

  it('desmarcar pagamento comum só apaga o pagamento', () => {
    const dados = dadosVazios({ pagamentos: [umPagamento({ id: 'pag-1' })] })
    const plano = desmarcarPagamento(dados, 'pag-1', agora())
    expect(plano).toEqual({
      atualizar: [{ aba: 'pagamentos', id: 'pag-1', campos: { apagadoEm: '2026-12-12' } }],
    })
  })
})
