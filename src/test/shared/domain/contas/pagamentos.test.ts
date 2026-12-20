import { describe, expect, it } from 'vitest'
import { aplicarPlano, editarRegra, type Agora } from '@/shared/domain/contas/editar-regra'
import {
  desmarcarPagamento,
  estadoDaParcela,
  jurosEDesconto,
  pagamentosDeParcelasApagadas,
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

  it('parcela de cartão com fatura fechada (sem pagamento) fica aberta', () => {
    // Cartão padrão: fecha dia 3, vence dia 10.
    const dados = dadosVazios({ cartoes: [umCartao()] })
    const parcelaDoCartao: Parcela = {
      ...parcela,
      cartaoId: 'cartao-1',
      mesFatura: '2026-12',
    }
    const estado = estadoDaParcela(parcelaDoCartao, dados, '2026-12-05')
    expect(estado.status).toBe('aberta')
  })

  it('parcela de cartão com fatura vencida (sem pagamento) fica vencida', () => {
    // Fatura vazia nunca vence: precisa de uma compra nela.
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [umaConta({ id: 'compra-1', cartaoId: 'cartao-1', data: '2026-12-01' })],
    })
    const parcelaDoCartao: Parcela = {
      ...parcela,
      cartaoId: 'cartao-1',
      mesFatura: '2026-12',
    }
    const estado = estadoDaParcela(parcelaDoCartao, dados, '2026-12-11')
    expect(estado.status).toBe('vencida')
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

  it('parcela que já está no cartão é recusada', () => {
    const conta = umaConta({ cartaoId: 'cartao-1' })
    expect(() =>
      planoPagarComCartao(
        { ...parcelaArmario, cartaoId: 'cartao-1', mesFatura: '2026-12' },
        conta,
        { cartaoId: 'cartao-1', vezes: 1, totalNoCartao: 100000, data: '2026-12-12' },
        agora(),
      ),
    ).toThrow('Essa conta já está no cartão.')
  })

  it('vezes precisa ser inteiro ≥ 1 e o total no cartão maior que zero', () => {
    const conta = umaConta({ valorTotal: 100000 })
    const pagar = (vezes: number, totalNoCartao: number) => () =>
      planoPagarComCartao(
        parcelaArmario,
        conta,
        { cartaoId: 'cartao-1', vezes, totalNoCartao, data: '2026-12-12' },
        agora(),
      )
    const mensagemVezes = 'O número de vezes precisa ser um número inteiro maior que zero.'
    expect(pagar(0, 100000)).toThrow(mensagemVezes)
    expect(pagar(1.5, 100000)).toThrow(mensagemVezes)
    expect(pagar(1, 0)).toThrow('O total no cartão precisa ser maior que zero.')
  })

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
      tipo: 'parcelada',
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
    expect(plano.conta.tipo).toBe('avista')
  })
})

describe('desmarcarPagamento', () => {
  it('desmarcar pagamento via cartão apaga a compra gerada (fatura ainda não paga)', () => {
    // Cartão padrão: fecha dia 3, vence dia 10. Compra em '2026-12-01' cai na
    // fatura '2026-12'; sem pagamento dela, não está paga.
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'conta-cartao-1',
          descricao: 'Armário (pago com cartão)',
          tipo: 'avista',
          valorTotal: 10000,
          parcelas: 1,
          cartaoId: 'cartao-1',
          data: '2026-12-01',
        }),
      ],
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

  it('desmarcar pagamento via cartão com a fatura já paga é recusado', () => {
    // Conta de R$ 100 paga com cartão em 1x; a fatura de 2027-01 (onde a
    // compra cai) já foi paga com R$ 100 — apagar a compra agora deixaria a
    // fatura com total 0 e viraria juros fantasma no pagamento dela.
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'conta-cartao-1',
          descricao: 'Armário (pago com cartão)',
          tipo: 'avista',
          valorTotal: 10000,
          parcelas: 1,
          cartaoId: 'cartao-1',
          data: '2027-01-01',
        }),
      ],
      pagamentos: [
        umPagamento({ id: 'pag-1', viaCartaoContaId: 'conta-cartao-1' }),
        umPagamentoDeFatura({
          id: 'pagamento-fatura-1',
          alvo: { tipo: 'fatura', cartaoId: 'cartao-1', mes: '2027-01' },
          valor: 10000,
        }),
      ],
    })

    expect(() => desmarcarPagamento(dados, 'pag-1', agora())).toThrow(
      'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.',
    )
  })

  it('desmarcar pagamento comum só apaga o pagamento', () => {
    const dados = dadosVazios({ pagamentos: [umPagamento({ id: 'pag-1' })] })
    const plano = desmarcarPagamento(dados, 'pag-1', agora())
    expect(plano).toEqual({
      atualizar: [{ aba: 'pagamentos', id: 'pag-1', campos: { apagadoEm: '2026-12-12' } }],
    })
  })
})

describe('pagamentosDeParcelasApagadas', () => {
  // Conta de luz parcelada em 3 (dez, jan, fev), com as duas primeiras pagas.
  const luz = umaConta({
    id: 'luz',
    tipo: 'parcelada',
    valorTotal: 30000,
    parcelas: 3,
    data: '2026-12-15',
  })
  const pagamentos = [
    umPagamento({ id: 'pag-1', alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 } }),
    umPagamento({ id: 'pag-2', alvo: { tipo: 'parcela', contaId: 'luz', indice: 2 } }),
    umPagamento({
      id: 'pag-velho',
      alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 },
      apagadoEm: '2026-12-10',
    }),
  ]
  const dados = dadosVazios({ contas: [luz], pagamentos })

  function apagar(escopo: 'este' | 'proximos' | 'todos', indice: number) {
    const plano = editarRegra(dados, 'luz', indice, { apagadoEm: '2026-12-12' }, escopo, agora())
    return pagamentosDeParcelasApagadas(dados, aplicarPlano(dados, plano), '2026-12-12')
  }

  it('todas: apaga os pagamentos ativos de todas as parcelas', () => {
    expect(apagar('todos', 1)).toEqual([
      { aba: 'pagamentos', id: 'pag-1', campos: { apagadoEm: '2026-12-12' } },
      { aba: 'pagamentos', id: 'pag-2', campos: { apagadoEm: '2026-12-12' } },
    ])
  })

  it('só esta: apaga só o pagamento daquela parcela', () => {
    expect(apagar('este', 2)).toEqual([
      { aba: 'pagamentos', id: 'pag-2', campos: { apagadoEm: '2026-12-12' } },
    ])
  })

  it('esta e as próximas: apaga os pagamentos a partir da parcela', () => {
    expect(apagar('proximos', 2)).toEqual([
      { aba: 'pagamentos', id: 'pag-2', campos: { apagadoEm: '2026-12-12' } },
    ])
  })
})
