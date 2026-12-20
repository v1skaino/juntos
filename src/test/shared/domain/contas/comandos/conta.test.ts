import { describe, expect, it } from 'vitest'
import { apagarConta, salvarConta } from '@/shared/domain/contas/comandos'
import {
  umaConta,
  umaEmpresa,
  umPagamento,
  umPagamentoDeFatura,
} from '@/test/shared/domain/contas/dados-de-teste'
import { agora, compra, dadosIniciais, EMAIL, HOJE, luz } from './base'

describe('salvarConta', () => {
  it('conta nova é inserida com os campos de registro', () => {
    const nova = { ...umaConta({ descricao: 'Mercado', data: '2026-12-18' }), id: undefined }
    const { plano } = salvarConta(dadosIniciais(), nova, undefined, undefined, agora())
    expect(plano.inserir.contas).toEqual([
      expect.objectContaining({
        descricao: 'Mercado',
        id: 'novo-1',
        criadoEm: HOJE,
        criadoPor: EMAIL,
      }),
    ])
  })

  it('conta existente edita a regra no escopo pedido', () => {
    const { plano } = salvarConta(
      dadosIniciais(),
      { ...luz, valorTotal: 30000 },
      'este',
      1,
      agora(),
    )
    expect(plano.inserir.excecoes).toEqual([
      expect.objectContaining({ contaId: 'luz', indice: 1, valor: 30000 }),
    ])
  })

  it('sem escopo edita todas', () => {
    const { plano } = salvarConta(
      dadosIniciais(),
      { ...luz, descricao: 'Energia' },
      undefined,
      undefined,
      agora(),
    )
    expect(plano).toEqual({
      inserir: {},
      atualizar: [{ aba: 'contas', id: 'luz', campos: { descricao: 'Energia' } }],
    })
  })

  it('assinatura sem parcelas na planilha (célula vazia) pode ser editada', () => {
    const netflix = umaConta({
      id: 'netflix',
      descricao: 'Netflix',
      tipo: 'assinatura',
      valorTotal: 5590,
      parcelas: undefined as unknown as number,
      data: '2026-12-15',
    })
    const dados = dadosIniciais({ contas: [netflix] })
    const { plano } = salvarConta(
      dados,
      { ...netflix, descricao: 'Netflix família' },
      'todos',
      1,
      agora(),
    )
    expect(plano.atualizar).toEqual([
      { aba: 'contas', id: 'netflix', campos: { descricao: 'Netflix família' } },
    ])
  })

  it('só este compara o valor com o da parcela (exceção) e volta ao da regra', () => {
    const assinatura = umaConta({ id: 'stream', tipo: 'assinatura', valorTotal: 4000 })
    const excecao = {
      id: 'exc-2',
      criadoEm: '2026-12-05',
      criadoPor: EMAIL,
      contaId: 'stream',
      indice: 2,
      valor: 5000,
    }
    const dados = dadosIniciais({ contas: [assinatura], excecoes: [excecao] })

    // A conta enviada é igual à regra: em "só este", o que conta é a parcela.
    const { plano } = salvarConta(dados, assinatura, 'este', 2, agora())
    expect(plano).toEqual({
      inserir: {},
      atualizar: [{ aba: 'excecoes', id: 'exc-2', campos: { valor: undefined } }],
    })
  })

  it('conta existente sem mudança não tem nada a gravar', () => {
    expect(salvarConta(dadosIniciais(), luz, 'todos', 1, agora())).toEqual({
      plano: { inserir: {}, atualizar: [] },
    })
  })

  it('edita o DAS (conta virtual da empresa)', () => {
    const dados = dadosIniciais({ empresas: [umaEmpresa()] })
    const { plano } = salvarConta(
      dados,
      { ...umaConta({ id: 'das:emp-1' }), valorTotal: 8000 },
      'este',
      1,
      agora(),
    )
    expect(plano.inserir.excecoes).toEqual([
      expect.objectContaining({ contaId: 'das:emp-1', indice: 1, valor: 8000 }),
    ])
  })

  it('mudar o valor de compra com fatura paga é recusado', () => {
    const dados = dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] })
    expect(() =>
      salvarConta(dados, { ...compra, valorTotal: 5000 }, undefined, undefined, agora()),
    ).toThrow('Essa compra já está numa fatura paga.')
  })

  it('nova compra numa fatura paga é recusada', () => {
    const dados = dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] })
    // 20/11 é depois do fechamento de novembro (dia 3): cai na fatura 2026-12, paga.
    const nova = { ...umaConta({ cartaoId: 'cartao-1', data: '2026-11-20' }), id: undefined }
    expect(() => salvarConta(dados, nova, undefined, undefined, agora())).toThrow(
      'Essa compra já está numa fatura paga.',
    )
  })

  it('0 parcelas ou dia 32 é recusada', () => {
    expect(() =>
      salvarConta(
        dadosIniciais(),
        { ...luz, id: undefined, parcelas: 0 },
        undefined,
        undefined,
        agora(),
      ),
    ).toThrow('O número de parcelas precisa ser um número inteiro maior que zero.')
    expect(() =>
      salvarConta(dadosIniciais(), { ...luz, dia: 32 }, undefined, undefined, agora()),
    ).toThrow('O dia precisa estar entre 1 e 31.')
  })
})

describe('apagarConta', () => {
  it('apaga a série inteira por padrão, como exclusão', () => {
    expect(apagarConta(dadosIniciais(), 'luz', undefined, undefined, agora())).toEqual({
      plano: {
        inserir: {},
        atualizar: [{ aba: 'contas', id: 'luz', campos: { apagadoEm: HOJE } }],
      },
      exclusao: true,
    })
  })

  it('"só esta" cria a exceção removida', () => {
    const { plano, exclusao } = apagarConta(dadosIniciais(), 'luz', 'este', 1, agora())
    expect(plano.inserir.excecoes).toEqual([
      expect.objectContaining({ contaId: 'luz', indice: 1, removida: true }),
    ])
    expect(exclusao).toBe(true)
  })

  it('apaga junto os pagamentos das parcelas apagadas', () => {
    const dados = dadosIniciais({
      pagamentos: [
        umPagamento({ id: 'pag-luz', alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 } }),
      ],
    })
    expect(apagarConta(dados, 'luz', undefined, undefined, agora()).plano.atualizar).toEqual([
      { aba: 'contas', id: 'luz', campos: { apagadoEm: HOJE } },
      { aba: 'pagamentos', id: 'pag-luz', campos: { apagadoEm: HOJE } },
    ])
  })

  it('apagar a compra gerada por "pagar com cartão" é recusado enquanto o pagamento vale', () => {
    const gerada = umaConta({
      id: 'gerada',
      descricao: 'Luz (pago com cartão)',
      data: '2026-12-15',
      cartaoId: 'cartao-1',
    })
    const viaCartao = umPagamento({
      id: 'pag-via',
      alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 },
      valor: 0,
      viaCartaoContaId: 'gerada',
    })
    const dados = dadosIniciais({ contas: [compra, luz, gerada], pagamentos: [viaCartao] })
    for (const escopo of ['este', 'proximos', 'todos'] as const) {
      expect(() => apagarConta(dados, 'gerada', escopo, 1, agora())).toThrow(
        'Desmarque o pagamento da conta de origem primeiro.',
      )
    }
    // Com o pagamento de origem desmarcado, a compra pode ser apagada.
    const desmarcado = { ...viaCartao, apagadoEm: HOJE }
    const depois = dadosIniciais({ contas: [compra, luz, gerada], pagamentos: [desmarcado] })
    expect(apagarConta(depois, 'gerada', undefined, undefined, agora()).exclusao).toBe(true)
  })

  it('apagar compra com fatura paga é recusado', () => {
    const dados = dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] })
    expect(() => apagarConta(dados, 'compra', undefined, undefined, agora())).toThrow(
      'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.',
    )
  })
})
