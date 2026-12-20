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
