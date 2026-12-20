import { describe, expect, it } from 'vitest'
import { alocarDevolucao, contasPorPessoa } from '@/shared/domain/contas/pessoas'
import {
  dadosVazios,
  umaConta,
  umaPessoa,
  umCartao,
  umMovimentoDivida,
} from '@/test/shared/domain/contas/dados-de-teste'
import type { MovimentoDivida } from '@/shared/domain/contas/types'

describe('contasPorPessoa', () => {
  it('nada vencido antes do início do uso do app conta como atrasado', () => {
    const dados = dadosVazios({
      config: { saldoInicial: 0, dataInicio: '2026-12-01' },
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      movimentosDivida: [
        umMovimentoDivida({
          pessoaId: 'pessoa-mae',
          valor: 30000,
          parcelas: 3,
          primeiroVencimento: '2026-10-10',
        }),
      ],
    })
    const [conta] = contasPorPessoa(dados, '2026-12', '2026-12-20')
    expect(conta.atrasado).toBe(10000)
    expect(conta.itensComData.every((i) => i.vencimento >= '2026-12-01')).toBe(true)
  })

  it('assinatura emprestada conta só até o mês de hoje e o total não depende do mês escolhido', () => {
    const dados = dadosVazios({
      config: { saldoInicial: 0, dataInicio: '2026-10-01' },
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      contas: [
        umaConta({
          id: 'netflix',
          descricao: 'Netflix',
          tipo: 'assinatura',
          valorTotal: 5000,
          data: '2026-10-15',
          dono: 'lucas@x.com',
          emprestadoPara: 'pessoa-mae',
        }),
      ],
    })

    const [dezembro] = contasPorPessoa(dados, '2026-12', '2026-12-20')
    expect(dezembro.total).toBe(15000)
    expect(dezembro.devido).toBe(15000)
    expect(dezembro.itensComData).toHaveLength(3)

    const [marco] = contasPorPessoa(dados, '2027-03', '2026-12-20')
    expect(marco.total).toBe(15000)
    expect(marco.esteMes).toBe(0)

    const [outubro] = contasPorPessoa(dados, '2026-10', '2026-12-20')
    expect(outubro.total).toBe(15000)
  })

  it('parcelada emprestada mantém todas as parcelas, inclusive as futuras', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      contas: [
        umaConta({
          id: 'tv',
          tipo: 'parcelada',
          valorTotal: 60000,
          parcelas: 6,
          jaPagas: 0,
          data: '2026-12-15',
          emprestadoPara: 'pessoa-mae',
        }),
      ],
    })
    const [conta] = contasPorPessoa(dados, '2026-12', '2026-12-05')
    expect(conta.itensComData).toHaveLength(6)
    expect(conta.total).toBe(60000)
  })

  it('Mãe deve 1000: geladeira 300 este mês + 700 sem data', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      contas: [
        umaConta({
          id: 'conta-geladeira',
          descricao: 'Geladeira',
          valorTotal: 30000,
          data: '2026-12-15',
          dono: 'lucas@x.com',
          emprestadoPara: 'pessoa-mae',
        }),
      ],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-mae-1',
          pessoaId: 'pessoa-mae',
          sentido: 'devem',
          tipo: 'emprestimo',
          valor: 70000,
          credor: 'lucas@x.com',
        }),
      ],
    })

    const [conta] = contasPorPessoa(dados, '2026-12', '2026-12-05')

    expect(conta.pessoaId).toBe('pessoa-mae')
    expect(conta.sentido).toBe('devem')
    expect(conta.credor).toBe('lucas@x.com')
    expect(conta.total).toBe(100000)
    expect(conta.esteMes).toBe(30000)
    expect(conta.semData).toBe(70000)
    expect(conta.atrasado).toBe(0)
    expect(conta.quitada).toBe(false)
    expect(conta.devido).toBe(100000)
    expect(conta.itensComData).toHaveLength(1)
    expect(conta.itensComData[0]).toMatchObject({
      contaId: 'conta-geladeira',
      indice: 1,
      valor: 30000,
      pago: 0,
    })
  })

  it('devolução de 500 quita a parcela do mês e abate 200 do sem data', () => {
    const base = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      contas: [
        umaConta({
          id: 'conta-geladeira',
          valorTotal: 30000,
          data: '2026-12-15',
          dono: 'lucas@x.com',
          emprestadoPara: 'pessoa-mae',
        }),
      ],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-mae-1',
          pessoaId: 'pessoa-mae',
          sentido: 'devem',
          valor: 70000,
          credor: 'lucas@x.com',
        }),
      ],
    })

    const [contaAntes] = contasPorPessoa(base, '2026-12', '2026-12-05')
    const alocacao = alocarDevolucao(contaAntes, 50000, '2026-12')
    expect(alocacao).toEqual({
      semData: 20000,
      comData: [{ contaId: 'conta-geladeira', indice: 1, valor: 30000 }],
    })

    const devolucao: MovimentoDivida = umMovimentoDivida({
      id: 'mov-devolucao-1',
      pessoaId: 'pessoa-mae',
      sentido: 'devem',
      tipo: 'abatimento',
      valor: 50000,
      credor: 'lucas@x.com',
      alocacao,
    })
    const depois = dadosVazios({
      ...base,
      movimentosDivida: [...base.movimentosDivida, devolucao],
    })

    const [contaDepois] = contasPorPessoa(depois, '2026-12', '2026-12-05')
    expect(contaDepois.itensComData[0].pago).toBe(30000)
    expect(contaDepois.esteMes).toBe(0)
    expect(contaDepois.semData).toBe(50000)
    expect(contaDepois.total).toBe(50000)
    expect(contaDepois.quitada).toBe(false)
  })

  it('devolução de 100 deixa 200 da parcela em aberto e vira atrasado depois do vencimento', () => {
    const base = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      contas: [
        umaConta({
          id: 'conta-geladeira',
          valorTotal: 30000,
          data: '2026-12-15',
          dono: 'lucas@x.com',
          emprestadoPara: 'pessoa-mae',
        }),
      ],
      movimentosDivida: [],
    })

    const [contaAntes] = contasPorPessoa(base, '2026-12', '2026-12-05')
    const alocacao = alocarDevolucao(contaAntes, 10000, '2026-12')
    expect(alocacao).toEqual({
      semData: 0,
      comData: [{ contaId: 'conta-geladeira', indice: 1, valor: 10000 }],
    })

    const devolucao: MovimentoDivida = umMovimentoDivida({
      id: 'mov-devolucao-1',
      pessoaId: 'pessoa-mae',
      sentido: 'devem',
      tipo: 'abatimento',
      valor: 10000,
      credor: 'lucas@x.com',
      alocacao,
    })
    const depois = dadosVazios({ ...base, movimentosDivida: [devolucao] })

    const antesDoVencimento = contasPorPessoa(depois, '2026-12', '2026-12-14')[0]
    expect(antesDoVencimento.itensComData[0].pago).toBe(10000)
    expect(antesDoVencimento.atrasado).toBe(0)

    const depoisDoVencimento = contasPorPessoa(depois, '2026-12', '2026-12-20')[0]
    expect(depoisDoVencimento.itensComData[0].pago).toBe(10000)
    expect(depoisDoVencimento.atrasado).toBe(20000)
  })

  it('escolha manual abate só o sem data', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      contas: [
        umaConta({
          id: 'conta-geladeira',
          valorTotal: 30000,
          data: '2026-12-15',
          dono: 'lucas@x.com',
          emprestadoPara: 'pessoa-mae',
        }),
      ],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-mae-1',
          pessoaId: 'pessoa-mae',
          sentido: 'devem',
          valor: 70000,
          credor: 'lucas@x.com',
        }),
      ],
    })

    const [conta] = contasPorPessoa(dados, '2026-12', '2026-12-05')
    const alocacao = alocarDevolucao(conta, 50000, '2026-12', { semData: 50000, comData: [] })
    expect(alocacao).toEqual({ semData: 50000, comData: [] })

    const devolucao: MovimentoDivida = umMovimentoDivida({
      id: 'mov-devolucao-1',
      pessoaId: 'pessoa-mae',
      sentido: 'devem',
      tipo: 'abatimento',
      valor: 50000,
      credor: 'lucas@x.com',
      alocacao,
    })
    const depois = dadosVazios({
      ...dados,
      movimentosDivida: [...dados.movimentosDivida, devolucao],
    })

    const [contaDepois] = contasPorPessoa(depois, '2026-12', '2026-12-05')
    expect(contaDepois.itensComData[0].pago).toBe(0)
    expect(contaDepois.esteMes).toBe(30000)
    expect(contaDepois.semData).toBe(20000)
    expect(contaDepois.total).toBe(50000)
  })

  it('dívida com o Pai cumulativa: 500 + 600 − 200 = 900', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-pai', nome: 'Pai' })],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-pai-1',
          pessoaId: 'pessoa-pai',
          sentido: 'devemos',
          valor: 50000,
          credor: 'yasmin@x.com',
        }),
        umMovimentoDivida({
          id: 'mov-pai-2',
          pessoaId: 'pessoa-pai',
          sentido: 'devemos',
          valor: 60000,
          credor: 'yasmin@x.com',
        }),
        umMovimentoDivida({
          id: 'mov-pai-abate-1',
          pessoaId: 'pessoa-pai',
          sentido: 'devemos',
          tipo: 'abatimento',
          valor: 20000,
          credor: 'yasmin@x.com',
          alocacao: { semData: 20000, comData: [] },
        }),
      ],
    })

    const [conta] = contasPorPessoa(dados, '2026-12', '2026-12-05')
    expect(conta.sentido).toBe('devemos')
    expect(conta.credor).toBe('yasmin@x.com')
    expect(conta.semData).toBe(90000)
    expect(conta.total).toBe(90000)
    expect(conta.devido).toBe(110000)
    expect(conta.quitada).toBe(false)
  })

  it('zerou vira quitada', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-pai', nome: 'Pai' })],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-pai-1',
          pessoaId: 'pessoa-pai',
          sentido: 'devemos',
          valor: 50000,
          credor: 'yasmin@x.com',
        }),
        umMovimentoDivida({
          id: 'mov-pai-abate-1',
          pessoaId: 'pessoa-pai',
          sentido: 'devemos',
          tipo: 'abatimento',
          valor: 50000,
          credor: 'yasmin@x.com',
          alocacao: { semData: 50000, comData: [] },
        }),
      ],
    })

    const [conta] = contasPorPessoa(dados, '2026-12', '2026-12-05')
    expect(conta.total).toBe(0)
    expect(conta.quitada).toBe(true)
  })

  it('Lucas deve à Yasmin quando marcou Emprestado para Lucas no cartão dela', () => {
    const dados = dadosVazios({
      cartoes: [umCartao({ id: 'cartao-yasmin', dono: 'yasmin@x.com' })],
      contas: [
        umaConta({
          id: 'conta-presente',
          descricao: 'Presente',
          valorTotal: 20000,
          data: '2026-12-02',
          dono: 'yasmin@x.com',
          cartaoId: 'cartao-yasmin',
          emprestadoPara: 'lucas@x.com',
        }),
      ],
    })

    const [conta] = contasPorPessoa(dados, '2026-12', '2026-12-05')
    expect(conta.pessoaId).toBe('lucas@x.com')
    expect(conta.sentido).toBe('devem')
    expect(conta.credor).toBe('yasmin@x.com')
  })

  it('empréstimo de R$ 500 em 3x a partir de 10/01 gera 16668/16666/16666 com data em jan, fev e mar', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-mae-yasmin', nome: 'Mãe da Yasmin' })],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-parcelado-1',
          pessoaId: 'pessoa-mae-yasmin',
          sentido: 'devemos',
          valor: 50000,
          parcelas: 3,
          primeiroVencimento: '2027-01-10',
          credor: 'yasmin@x.com',
        }),
      ],
    })

    const [conta] = contasPorPessoa(dados, '2027-01', '2027-01-01')
    expect(conta.itensComData).toHaveLength(3)
    expect(conta.itensComData.map((i) => i.valor)).toEqual([16668, 16666, 16666])
    expect(conta.itensComData.map((i) => i.vencimento)).toEqual([
      '2027-01-10',
      '2027-02-10',
      '2027-03-10',
    ])
    expect(conta.itensComData.map((i) => i.contaId)).toEqual([
      'mov-parcelado-1',
      'mov-parcelado-1',
      'mov-parcelado-1',
    ])
  })

  it('Mãe deve ao Lucas e à Yasmin vira duas contas', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      cartoes: [umCartao({ id: 'cartao-lucas', dono: 'lucas@x.com' })],
      contas: [
        umaConta({
          id: 'conta-geladeira',
          valorTotal: 30000,
          data: '2026-12-02',
          dono: 'lucas@x.com',
          cartaoId: 'cartao-lucas',
          emprestadoPara: 'pessoa-mae',
        }),
      ],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-mae-yasmin',
          pessoaId: 'pessoa-mae',
          sentido: 'devem',
          valor: 50000,
          credor: 'yasmin@x.com',
        }),
      ],
    })

    const contas = contasPorPessoa(dados, '2026-12', '2026-12-05')
    expect(contas).toHaveLength(2)

    const comLucas = contas.find((c) => c.credor === 'lucas@x.com')
    const comYasmin = contas.find((c) => c.credor === 'yasmin@x.com')
    expect(comLucas?.pessoaId).toBe('pessoa-mae')
    expect(comLucas?.sentido).toBe('devem')
    expect(comLucas?.total).toBe(30000)
    expect(comYasmin?.pessoaId).toBe('pessoa-mae')
    expect(comYasmin?.sentido).toBe('devem')
    expect(comYasmin?.total).toBe(50000)
  })
})

describe('alocarDevolucao', () => {
  it('devolução maior que o total é recusada', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      contas: [
        umaConta({
          id: 'conta-geladeira',
          valorTotal: 30000,
          data: '2026-12-15',
          dono: 'lucas@x.com',
          emprestadoPara: 'pessoa-mae',
        }),
      ],
    })

    const [conta] = contasPorPessoa(dados, '2026-12', '2026-12-05')
    expect(() => alocarDevolucao(conta, 30001, '2026-12')).toThrow(
      'O valor é maior que o que falta (R$ 300,00).',
    )
  })

  it('atrasado é quitado antes da parcela do mês', () => {
    const dados = dadosVazios({
      config: { saldoInicial: 0, dataInicio: '2026-01-01' },
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-parcelado-atraso',
          pessoaId: 'pessoa-mae',
          sentido: 'devem',
          valor: 50000,
          parcelas: 2,
          primeiroVencimento: '2026-11-10',
          credor: 'lucas@x.com',
        }),
      ],
    })

    const [conta] = contasPorPessoa(dados, '2026-12', '2026-12-05')
    const alocacao = alocarDevolucao(conta, 30000, '2026-12')
    expect(alocacao).toEqual({
      semData: 0,
      comData: [
        { contaId: 'mov-parcelado-atraso', indice: 1, valor: 25000 },
        { contaId: 'mov-parcelado-atraso', indice: 2, valor: 5000 },
      ],
    })
  })

  it('sobra depois do mês quita as parcelas futuras e não deixa o sem data negativo', () => {
    // 3x R$ 100 emprestados (dez, jan, fev) e R$ 300 devolvidos em dezembro.
    const base = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      contas: [
        umaConta({
          id: 'conta-3x',
          tipo: 'parcelada',
          valorTotal: 30000,
          parcelas: 3,
          data: '2026-12-15',
          dono: 'lucas@x.com',
          emprestadoPara: 'pessoa-mae',
        }),
      ],
    })

    const [conta] = contasPorPessoa(base, '2026-12', '2026-12-20')
    const alocacao = alocarDevolucao(conta, 30000, '2026-12')
    expect(alocacao).toEqual({
      semData: 0,
      comData: [
        { contaId: 'conta-3x', indice: 1, valor: 10000 },
        { contaId: 'conta-3x', indice: 2, valor: 10000 },
        { contaId: 'conta-3x', indice: 3, valor: 10000 },
      ],
    })

    const depois = dadosVazios({
      ...base,
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-devolucao',
          pessoaId: 'pessoa-mae',
          tipo: 'abatimento',
          valor: 30000,
          data: '2026-12-20',
          alocacao,
        }),
      ],
    })
    const [emMarco] = contasPorPessoa(depois, '2027-03', '2027-03-20')
    expect(emMarco.semData).toBe(0)
    expect(emMarco.atrasado).toBe(0)
    expect(emMarco.quitada).toBe(true)
  })

  it('ordem: atrasado, do mês, futuras (mais antigas primeiro) e só então o sem data', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      contas: [
        umaConta({
          id: 'conta-3x',
          tipo: 'parcelada',
          valorTotal: 30000,
          parcelas: 3,
          data: '2026-11-15',
          dono: 'lucas@x.com',
          emprestadoPara: 'pessoa-mae',
        }),
      ],
      config: { saldoInicial: 0, dataInicio: '2026-01-01' },
      movimentosDivida: [
        umMovimentoDivida({ id: 'mov-avulso', pessoaId: 'pessoa-mae', valor: 5000 }),
      ],
    })

    const [conta] = contasPorPessoa(dados, '2026-12', '2026-12-20')
    expect(alocarDevolucao(conta, 32000, '2026-12')).toEqual({
      semData: 2000,
      comData: [
        { contaId: 'conta-3x', indice: 1, valor: 10000 },
        { contaId: 'conta-3x', indice: 2, valor: 10000 },
        { contaId: 'conta-3x', indice: 3, valor: 10000 },
      ],
    })
  })

  it('escolha com o mesmo item repetido soma as partes antes de comparar', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      contas: [
        umaConta({
          id: 'conta-geladeira',
          valorTotal: 30000,
          data: '2026-12-15',
          dono: 'lucas@x.com',
          emprestadoPara: 'pessoa-mae',
        }),
      ],
      movimentosDivida: [
        umMovimentoDivida({ id: 'mov-avulso', pessoaId: 'pessoa-mae', valor: 50000 }),
      ],
    })

    const [conta] = contasPorPessoa(dados, '2026-12', '2026-12-05')
    expect(() =>
      alocarDevolucao(conta, 40000, '2026-12', {
        semData: 0,
        comData: [
          { contaId: 'conta-geladeira', indice: 1, valor: 20000 },
          { contaId: 'conta-geladeira', indice: 1, valor: 20000 },
        ],
      }),
    ).toThrow('A divisão passa do que falta.')
  })

  it('escolha que não fecha é recusada', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      contas: [
        umaConta({
          id: 'conta-geladeira',
          valorTotal: 30000,
          data: '2026-12-15',
          dono: 'lucas@x.com',
          emprestadoPara: 'pessoa-mae',
        }),
      ],
    })

    const [conta] = contasPorPessoa(dados, '2026-12', '2026-12-05')
    expect(() =>
      alocarDevolucao(conta, 10000, '2026-12', {
        semData: 5000,
        comData: [{ contaId: 'conta-geladeira', indice: 1, valor: 1000 }],
      }),
    ).toThrow('A divisão não fecha com o valor da devolução.')
  })

  it('escolha acima do que falta é recusada', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-mae', nome: 'Mãe' })],
      contas: [
        umaConta({
          id: 'conta-geladeira',
          valorTotal: 20000,
          data: '2026-12-15',
          dono: 'lucas@x.com',
          emprestadoPara: 'pessoa-mae',
        }),
      ],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-mae-1',
          pessoaId: 'pessoa-mae',
          sentido: 'devem',
          valor: 20000,
          credor: 'lucas@x.com',
        }),
      ],
    })

    const [conta] = contasPorPessoa(dados, '2026-12', '2026-12-05')
    expect(() =>
      alocarDevolucao(conta, 25000, '2026-12', {
        semData: 0,
        comData: [{ contaId: 'conta-geladeira', indice: 1, valor: 25000 }],
      }),
    ).toThrow('A divisão passa do que falta.')
  })
})
