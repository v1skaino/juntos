import { describe, expect, it } from 'vitest'
import { validarCartao, validarConta, validarMovimento } from '@/shared/domain/contas/validacoes'
import { umaConta, umCartao, umMovimentoDivida } from '@/test/shared/domain/contas/dados-de-teste'

describe('validarConta', () => {
  it('aceita uma conta normal', () => {
    expect(() => validarConta(umaConta())).not.toThrow()
  })

  it('recusa parcelas 0 ou quebradas', () => {
    const mensagem = 'O número de parcelas precisa ser um número inteiro maior que zero.'
    expect(() => validarConta(umaConta({ parcelas: 0 }))).toThrow(mensagem)
    expect(() => validarConta(umaConta({ parcelas: 1.5 }))).toThrow(mensagem)
  })

  it('aceita assinatura sem parcelas (célula vazia na planilha)', () => {
    const assinatura = umaConta({ tipo: 'assinatura', parcelas: undefined as unknown as number })
    expect(() => validarConta(assinatura)).not.toThrow()
  })

  it('recusa parcelada ou à vista sem parcelas', () => {
    const mensagem = 'O número de parcelas precisa ser um número inteiro maior que zero.'
    const semParcelas = undefined as unknown as number
    expect(() => validarConta(umaConta({ tipo: 'parcelada', parcelas: semParcelas }))).toThrow(
      mensagem,
    )
    expect(() => validarConta(umaConta({ parcelas: semParcelas }))).toThrow(mensagem)
  })

  it('parcelada precisa de pelo menos 2 parcelas', () => {
    expect(() => validarConta(umaConta({ tipo: 'parcelada', parcelas: 1 }))).toThrow(
      'Parcelada precisa de pelo menos 2 parcelas.',
    )
    expect(() => validarConta(umaConta({ tipo: 'parcelada', parcelas: 2 }))).not.toThrow()
  })

  it('já pagas vai de 0 até o número de parcelas (todas pagas vale)', () => {
    const mensagem = 'As parcelas já pagas precisam ser de 0 até o número de parcelas.'
    const parcelada = { tipo: 'parcelada' as const, parcelas: 10 }
    expect(() => validarConta(umaConta({ ...parcelada, jaPagas: 10 }))).not.toThrow()
    expect(() => validarConta(umaConta({ ...parcelada, jaPagas: 11 }))).toThrow(mensagem)
    expect(() => validarConta(umaConta({ ...parcelada, jaPagas: -1 }))).toThrow(mensagem)
    expect(() => validarConta(umaConta({ ...parcelada, jaPagas: 1.5 }))).toThrow(mensagem)
    // Célula vazia na planilha conta como zero.
    expect(() =>
      validarConta(umaConta({ ...parcelada, jaPagas: undefined as unknown as number })),
    ).not.toThrow()
  })

  it('editar uma linha antiga sem mexer em tipo, parcelas ou já pagas não trava', () => {
    const antiga = umaConta({ tipo: 'parcelada', parcelas: 1, jaPagas: 3 })
    expect(() => validarConta({ ...antiga, descricao: 'Novo nome' }, antiga)).not.toThrow()
    expect(() => validarConta({ ...antiga, parcelas: 1, tipo: 'parcelada' }, antiga)).not.toThrow()
    // mexeu nas parcelas: aí vale a regra
    expect(() => validarConta({ ...antiga, parcelas: 2 }, antiga)).toThrow(
      'As parcelas já pagas precisam ser de 0 até o número de parcelas.',
    )
    const avista = umaConta()
    expect(() => validarConta({ ...avista, tipo: 'parcelada' }, avista)).toThrow(
      'Parcelada precisa de pelo menos 2 parcelas.',
    )
  })

  it('recusa valor zero e valor negativo fora do cartão', () => {
    expect(() => validarConta(umaConta({ valorTotal: 0 }))).toThrow(
      'O valor precisa ser maior que zero.',
    )
    expect(() => validarConta(umaConta({ valorTotal: -500 }))).toThrow(
      'Valor negativo (estorno) só vale para compra no cartão.',
    )
  })

  it('aceita estorno (valor negativo) numa compra no cartão', () => {
    expect(() => validarConta(umaConta({ valorTotal: -500, cartaoId: 'cartao-1' }))).not.toThrow()
  })

  it('recusa valor em centavos quebrados', () => {
    expect(() => validarConta(umaConta({ valorTotal: 10.5 }))).toThrow(
      'O valor precisa estar em centavos inteiros.',
    )
  })

  it('recusa dia 32 ou 0', () => {
    expect(() => validarConta(umaConta({ dia: 32 }))).toThrow('O dia precisa estar entre 1 e 31.')
    expect(() => validarConta(umaConta({ dia: 0 }))).toThrow('O dia precisa estar entre 1 e 31.')
  })
})

describe('validarCartao', () => {
  it('aceita um cartão normal', () => {
    expect(() => validarCartao(umCartao())).not.toThrow()
  })

  it('recusa dia de fechamento ou vencimento fora de 1 a 31', () => {
    expect(() => validarCartao(umCartao({ diaFechamento: 32 }))).toThrow(
      'O dia precisa estar entre 1 e 31.',
    )
    expect(() => validarCartao(umCartao({ diaVencimento: 0 }))).toThrow(
      'O dia precisa estar entre 1 e 31.',
    )
  })
})

describe('validarMovimento', () => {
  it('recusa valor zero ou negativo', () => {
    expect(() => validarMovimento(umMovimentoDivida({ valor: 0 }))).toThrow(
      'O valor precisa ser maior que zero.',
    )
    expect(() => validarMovimento(umMovimentoDivida({ valor: -1 }))).toThrow(
      'O valor precisa ser maior que zero.',
    )
  })

  it('aceita valor positivo', () => {
    expect(() => validarMovimento(umMovimentoDivida())).not.toThrow()
  })

  it('empréstimo parcelado: parcelas inteiras ≥ 1 e primeiro vencimento', () => {
    const parcelas = 'O número de parcelas precisa ser um número inteiro maior que zero.'
    expect(() =>
      validarMovimento(umMovimentoDivida({ parcelas: 0, primeiroVencimento: '2027-01-10' })),
    ).toThrow(parcelas)
    expect(() =>
      validarMovimento(umMovimentoDivida({ parcelas: 2.5, primeiroVencimento: '2027-01-10' })),
    ).toThrow(parcelas)
    expect(() => validarMovimento(umMovimentoDivida({ parcelas: 3 }))).toThrow(
      'Informe o primeiro vencimento.',
    )
    expect(() =>
      validarMovimento(umMovimentoDivida({ parcelas: 3, primeiroVencimento: '2027-01-10' })),
    ).not.toThrow()
  })
})
