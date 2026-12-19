import { describe, expect, it } from 'vitest'
import { desmarcarPagamento, pagarComCartao, pagarParcela } from '@/shared/domain/contas/comandos'
import { umPagamento, umPagamentoDeFatura } from '@/test/shared/domain/contas/dados-de-teste'
import { agora, dadosIniciais, EMAIL, HOJE, parcelaDaCompra, parcelaDaLuz } from './base'

const pagoLuz = umPagamento({ alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 } })

describe('pagarParcela', () => {
  it('insere o pagamento da parcela feito por quem usa', () => {
    expect(pagarParcela(dadosIniciais(), parcelaDaLuz, 24100, '2026-12-15', agora())).toEqual({
      plano: {
        inserir: {
          pagamentos: [
            {
              id: 'novo-1',
              criadoEm: HOJE,
              criadoPor: EMAIL,
              alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 },
              valor: 24100,
              data: '2026-12-15',
              quem: EMAIL,
            },
          ],
        },
        atualizar: [],
      },
    })
  })

  it('parcela já paga é recusada', () => {
    const dados = dadosIniciais({ pagamentos: [pagoLuz] })
    expect(() => pagarParcela(dados, parcelaDaLuz, 24100, HOJE, agora())).toThrow(
      'Essa conta já está paga.',
    )
  })

  it('parcela no cartão é recusada (vai com a fatura)', () => {
    expect(() => pagarParcela(dadosIniciais(), parcelaDaCompra, 10000, HOJE, agora())).toThrow(
      'Parcela no cartão é paga junto com a fatura.',
    )
  })
})

describe('pagarComCartao', () => {
  const opcoes = { cartaoId: 'cartao-1', vezes: 2, totalNoCartao: 26000, data: HOJE }

  it('insere a compra no cartão e o pagamento da parcela no mesmo plano', () => {
    const { plano } = pagarComCartao(dadosIniciais(), parcelaDaLuz, opcoes, agora())

    expect(plano.inserir.contas).toEqual([
      expect.objectContaining({ cartaoId: 'cartao-1', valorTotal: 26000, parcelas: 2 }),
    ])
    const [conta] = plano.inserir.contas ?? []
    expect(plano.inserir.pagamentos).toEqual([
      expect.objectContaining({
        alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 },
        valor: 0,
        jurosMarcados: 1900,
        viaCartaoContaId: conta.id,
      }),
    ])
    expect(plano.atualizar).toEqual([])
  })

  it('parcela já paga é recusada', () => {
    const dados = dadosIniciais({ pagamentos: [pagoLuz] })
    expect(() =>
      pagarComCartao(dados, parcelaDaLuz, { ...opcoes, vezes: 1, totalNoCartao: 24100 }, agora()),
    ).toThrow('Essa conta já está paga.')
  })

  it('parcela que já está no cartão é recusada', () => {
    expect(() =>
      pagarComCartao(
        dadosIniciais(),
        parcelaDaCompra,
        { ...opcoes, vezes: 1, totalNoCartao: 10000 },
        agora(),
      ),
    ).toThrow('Essa conta já está no cartão.')
  })

  it('compra numa data de fatura já paga é recusada', () => {
    const dados = dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] })
    // 20/11 cai na fatura 2026-12, já paga
    expect(() =>
      pagarComCartao(
        dados,
        parcelaDaLuz,
        { ...opcoes, vezes: 1, totalNoCartao: 24100, data: '2026-11-20' },
        agora(),
      ),
    ).toThrow('Essa compra já está numa fatura paga.')
  })

  it('conta que não existe é recusada', () => {
    expect(() =>
      pagarComCartao(dadosIniciais(), { ...parcelaDaLuz, contaId: 'sumiu' }, opcoes, agora()),
    ).toThrow('Conta sumiu não encontrada')
  })
})

describe('desmarcarPagamento', () => {
  it('apaga o pagamento, como exclusão', () => {
    const dados = dadosIniciais({ pagamentos: [umPagamento({ id: 'pag-1' })] })
    expect(desmarcarPagamento(dados, 'pag-1', agora())).toEqual({
      plano: {
        inserir: {},
        atualizar: [{ aba: 'pagamentos', id: 'pag-1', campos: { apagadoEm: HOJE } }],
      },
      exclusao: true,
    })
  })

  it('pagamento que não existe é recusado', () => {
    expect(() => desmarcarPagamento(dadosIniciais(), 'pag-x', agora())).toThrow(
      'Pagamento pag-x não encontrado',
    )
  })
})
