import { describe, expect, it } from 'vitest'
import { salvarCartao } from '@/shared/domain/contas/comandos'
import { umCartao, umPagamentoDeFatura } from '@/test/shared/domain/contas/dados-de-teste'
import { agora, compra, dadosIniciais, EMAIL, HOJE, luz } from './base'

describe('salvarCartao', () => {
  it('cartão novo entra com os campos de registro', () => {
    const resultado = salvarCartao(
      dadosIniciais({ cartoes: [] }),
      { ...umCartao(), id: undefined },
      agora(),
    )
    expect(resultado.valor).toEqual({
      ...umCartao(),
      id: 'novo-1',
      criadoEm: HOJE,
      criadoPor: EMAIL,
    })
    expect(resultado.plano.inserir.cartoes).toEqual([resultado.valor])
  })

  it('salvar existente grava só os campos que mudaram (ausente limpa)', () => {
    const dados = dadosIniciais({ cartoes: [umCartao({ final4: '1234' })] })

    const resultado = salvarCartao(dados, { ...umCartao(), apelido: 'Roxo' }, agora())

    expect(resultado.plano).toEqual({
      inserir: {},
      atualizar: [
        { aba: 'cartoes', id: 'cartao-1', campos: { apelido: 'Roxo', final4: undefined } },
      ],
    })
    expect(resultado.valor).toEqual({ ...umCartao(), apelido: 'Roxo' })
  })

  it('sem mudança não tem nada a gravar', () => {
    const resultado = salvarCartao(dadosIniciais(), umCartao(), agora())
    expect(resultado.plano).toEqual({ inserir: {}, atualizar: [] })
    expect(resultado.valor).toEqual(umCartao())
  })

  it('dia 32 é recusado', () => {
    expect(() =>
      salvarCartao(dadosIniciais(), { ...umCartao(), diaVencimento: 32 }, agora()),
    ).toThrow('O dia precisa estar entre 1 e 31.')
  })

  it('mudar o fechamento com fatura paga é recusado', () => {
    const dados = dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] })
    // fechamento no dia 1: a compra de 01/12 sai da fatura de dezembro (paga)
    expect(() => salvarCartao(dados, { ...umCartao(), diaFechamento: 1 }, agora())).toThrow(
      'Essa compra já está numa fatura paga.',
    )
  })

  it('mudar o apelido com fatura paga pode (não mexe em total)', () => {
    const dados = dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] })
    expect(() => salvarCartao(dados, { ...umCartao(), apelido: 'Roxo' }, agora())).not.toThrow()
  })

  it('apagar cartão com compras é recusado; arquivar pode', () => {
    expect(() =>
      salvarCartao(dadosIniciais(), { ...umCartao(), apagadoEm: HOJE }, agora()),
    ).toThrow('Esse cartão tem compras. Arquive em vez de apagar.')

    const arquivar = salvarCartao(dadosIniciais(), { ...umCartao(), arquivadoEm: HOJE }, agora())
    expect(arquivar.plano.atualizar).toEqual([
      { aba: 'cartoes', id: 'cartao-1', campos: { arquivadoEm: HOJE } },
    ])
    expect(arquivar.exclusao).toBe(false)
  })

  it('cartão sem compras (ou só com compras apagadas) pode ser apagado, como exclusão', () => {
    for (const contas of [[luz], [luz, { ...compra, apagadoEm: '2026-12-02' }]]) {
      const resultado = salvarCartao(
        dadosIniciais({ contas }),
        { ...umCartao(), apagadoEm: HOJE },
        agora(),
      )
      expect(resultado.plano.atualizar).toEqual([
        { aba: 'cartoes', id: 'cartao-1', campos: { apagadoEm: HOJE } },
      ])
      expect(resultado.exclusao).toBe(true)
    }
  })
})
