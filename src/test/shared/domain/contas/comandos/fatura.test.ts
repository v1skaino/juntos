import { describe, expect, it } from 'vitest'
import { ajustarFatura, pagarFatura } from '@/shared/domain/contas/comandos'
import { umPagamentoDeFatura } from '@/test/shared/domain/contas/dados-de-teste'
import { agora, dadosIniciais, EMAIL, HOJE } from './base'

const paga = () => dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] })

describe('pagarFatura', () => {
  it('abaixo do total é recusado', () => {
    expect(() => pagarFatura(dadosIniciais(), 'cartao-1', '2026-12', 9999, HOJE, agora())).toThrow(
      'O valor pago não pode ser menor que o total da fatura',
    )
  })

  it('no total insere o pagamento da fatura', () => {
    expect(pagarFatura(dadosIniciais(), 'cartao-1', '2026-12', 10000, HOJE, agora())).toEqual({
      plano: {
        inserir: {
          pagamentos: [
            {
              id: 'novo-1',
              criadoEm: HOJE,
              criadoPor: EMAIL,
              alvo: { tipo: 'fatura', cartaoId: 'cartao-1', mes: '2026-12' },
              valor: 10000,
              data: HOJE,
              quem: EMAIL,
            },
          ],
        },
        atualizar: [],
      },
    })
  })

  it('fatura já paga é recusada', () => {
    expect(() => pagarFatura(paga(), 'cartao-1', '2026-12', 10000, HOJE, agora())).toThrow(
      'Essa fatura já está paga.',
    )
  })
})

describe('ajustarFatura', () => {
  it('insere o ajuste ao valor do banco', () => {
    expect(
      ajustarFatura(dadosIniciais(), 'cartao-1', '2026-12', 20000, 'juros', agora()).plano,
    ).toEqual({
      inserir: {
        ajustesFatura: [
          {
            id: 'novo-1',
            criadoEm: HOJE,
            criadoPor: EMAIL,
            cartaoId: 'cartao-1',
            mes: '2026-12',
            valorBanco: 20000,
            tipo: 'juros',
          },
        ],
      },
      atualizar: [],
    })
  })

  it('abaixo do que já foi lançado é recusado', () => {
    expect(() =>
      ajustarFatura(dadosIniciais(), 'cartao-1', '2026-12', 5000, 'outros', agora()),
    ).toThrow('O valor não pode ser menor que o que já foi lançado')
  })

  it('numa fatura paga é recusado', () => {
    expect(() => ajustarFatura(paga(), 'cartao-1', '2026-12', 20000, 'outros', agora())).toThrow(
      'Essa fatura já está paga. Desmarque o pagamento da fatura primeiro.',
    )
  })
})
