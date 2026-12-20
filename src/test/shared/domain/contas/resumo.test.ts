import { describe, expect, it } from 'vitest'
import { resumoDoMes, saldoAcumulado } from '@/shared/domain/contas/resumo'
import {
  dadosVazios,
  umaCategoria,
  umaConta,
  umaEmpresa,
  umaEntrada,
  umaExcecao,
  umaPessoa,
  umAjusteFatura,
  umCartao,
  umMovimentoDivida,
  umPagamento,
  umPagamentoDeFatura,
  umRecebimento,
} from '@/test/shared/domain/contas/dados-de-teste'

const LUCAS = 'lucas@x.com'
const YASMIN = 'yasmin@x.com'

const categoriaEmprestado = umaCategoria({
  id: 'cat-emprestado',
  nome: 'Emprestado',
  fixa: 'emprestado',
})

describe('resumoDoMes — saldo (caixa)', () => {
  it('compra no cartão não sai do saldo no mês da compra, só quando a fatura é paga', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      // compra em 11/12, depois do fechamento (dia 3): cai na fatura de janeiro
      contas: [umaConta({ cartaoId: 'cartao-1', valorTotal: 10000, data: '2026-12-11' })],
      pagamentos: [
        umPagamentoDeFatura({
          alvo: { tipo: 'fatura', cartaoId: 'cartao-1', mes: '2027-01' },
          valor: 10000,
          data: '2027-01-08',
        }),
      ],
    })

    const dezembro = resumoDoMes(dados, '2026-12', 'casal', '2027-01-08')
    expect(dezembro.saiu).toBe(0)
    expect(dezembro.porCategoria).toEqual([])

    const janeiro = resumoDoMes(dados, '2027-01', 'casal', '2027-01-08')
    expect(janeiro.saiu).toBe(10000)
    expect(janeiro.saldoMes).toBe(-10000)
    expect(janeiro.porCategoria).toEqual([{ categoriaId: 'cat-casa', valor: 10000 }])
  })

  it('pagar com cartão não conta duas vezes: parcela original 0, sai quando as faturas são pagas', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({ id: 'conta-1', valorTotal: 24100, data: '2026-12-11' }),
        umaConta({
          id: 'conta-2',
          descricao: 'Geladeira (pago com cartão)',
          tipo: 'parcelada',
          valorTotal: 25000,
          parcelas: 2,
          data: '2026-12-12',
          cartaoId: 'cartao-1',
        }),
      ],
      pagamentos: [
        umPagamento({
          id: 'pag-via-cartao',
          alvo: { tipo: 'parcela', contaId: 'conta-1', indice: 1 },
          valor: 0,
          data: '2026-12-12',
          viaCartaoContaId: 'conta-2',
          jurosMarcados: 900,
        }),
        umPagamentoDeFatura({
          id: 'pag-fatura-jan',
          alvo: { tipo: 'fatura', cartaoId: 'cartao-1', mes: '2027-01' },
          valor: 12500,
          data: '2027-01-10',
        }),
      ],
    })

    const dezembro = resumoDoMes(dados, '2026-12', 'casal', '2027-01-10')
    expect(dezembro.saiu).toBe(0)
    expect(dezembro.juros.mes).toBe(900)
    expect(dezembro.porCategoria).toEqual([])

    const janeiro = resumoDoMes(dados, '2027-01', 'casal', '2027-01-10')
    expect(janeiro.saiu).toBe(12500)
    expect(janeiro.juros.mes).toBe(0)
    expect(janeiro.porCategoria).toEqual([{ categoriaId: 'cat-casa', valor: 12500 }])

    const fevereiro = resumoDoMes(dados, '2027-02', 'casal', '2027-01-10')
    expect(fevereiro.saiu).toBe(0)
  })

  it('abatimento sai do saldo, aumento de dívida não', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa()],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-emprestimo',
          sentido: 'devemos',
          tipo: 'emprestimo',
          valor: 50000,
          data: '2026-12-05',
        }),
        umMovimentoDivida({
          id: 'mov-aumento',
          sentido: 'devemos',
          tipo: 'emprestimo',
          valor: 20000,
          data: '2026-12-08',
        }),
        umMovimentoDivida({
          id: 'mov-abatimento',
          sentido: 'devemos',
          tipo: 'abatimento',
          valor: 10000,
          data: '2026-12-10',
        }),
      ],
    })

    const resumo = resumoDoMes(dados, '2026-12', 'casal', '2026-12-12')
    expect(resumo.saiu).toBe(10000)
    expect(resumo.entrou).toBe(0)
    expect(resumo.saldoMes).toBe(-10000)
  })

  it('dinheiro emprestado a alguém de fora sai do saldo do credor no mês da data', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa({ id: 'pessoa-pai', nome: 'Pai' })],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-emprestei',
          pessoaId: 'pessoa-pai',
          sentido: 'devem',
          tipo: 'emprestimo',
          valor: 50000,
          data: '2026-12-05',
          credor: LUCAS,
        }),
        umMovimentoDivida({
          id: 'mov-emprestei-parcelado',
          pessoaId: 'pessoa-pai',
          sentido: 'devem',
          tipo: 'emprestimo',
          valor: 30000,
          data: '2026-12-06',
          credor: LUCAS,
          parcelas: 3,
          primeiroVencimento: '2027-01-10',
        }),
        // Empréstimo entre o casal não mexe no saldo.
        umMovimentoDivida({
          id: 'mov-casal',
          pessoaId: YASMIN,
          sentido: 'devem',
          tipo: 'emprestimo',
          valor: 7000,
          data: '2026-12-07',
          credor: LUCAS,
        }),
      ],
    })

    const dezembro = resumoDoMes(dados, '2026-12', 'casal', '2026-12-12')
    expect(dezembro.saiu).toBe(80000)
    expect(dezembro.saldoMes).toBe(-80000)
    expect(dezembro.porCategoria).toEqual([])
    expect(resumoDoMes(dados, '2026-12', LUCAS, '2026-12-12').saiu).toBe(80000)
    expect(resumoDoMes(dados, '2026-12', YASMIN, '2026-12-12').saiu).toBe(0)
    expect(resumoDoMes(dados, '2027-01', 'casal', '2027-01-12').saiu).toBe(0)
  })

  it('acerto entre o casal não mexe no saldo', () => {
    const dados = dadosVazios({
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-acerto',
          pessoaId: YASMIN,
          sentido: 'devem',
          tipo: 'abatimento',
          valor: 3000,
          data: '2026-12-10',
          credor: LUCAS,
        }),
        umMovimentoDivida({
          id: 'mov-acerto-2',
          pessoaId: LUCAS,
          sentido: 'devemos',
          tipo: 'abatimento',
          valor: 2000,
          data: '2026-12-10',
          credor: YASMIN,
        }),
      ],
    })

    const resumo = resumoDoMes(dados, '2026-12', 'casal', '2026-12-12')
    expect(resumo.entrou).toBe(0)
    expect(resumo.saiu).toBe(0)
  })

  it('devolução da mãe entra no saldo mas não em porCategoria de entradas', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa()],
      categorias: [categoriaEmprestado],
      contas: [
        umaConta({
          id: 'conta-emprestada',
          valorTotal: 30000,
          data: '2026-12-20',
          dono: LUCAS,
          categoriaId: 'cat-emprestado',
          emprestadoPara: 'pessoa-1',
        }),
      ],
      entradas: [umaEntrada({ valor: 100000, categoriaId: 'cat-salario' })],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-devolucao',
          sentido: 'devem',
          tipo: 'abatimento',
          valor: 5000,
          data: '2026-12-15',
          alocacao: {
            semData: 0,
            comData: [{ contaId: 'conta-emprestada', indice: 1, valor: 5000 }],
          },
        }),
      ],
    })

    const resumo = resumoDoMes(dados, '2026-12', 'casal', '2026-12-16')
    expect(resumo.entrou).toBe(105000)
    expect(resumo.saldoMes).toBe(105000)
    expect(resumo.porCategoria).toEqual([])
  })
})

describe('resumoDoMes — competência', () => {
  it('compra emprestada não aparece em quemGastou nem porCategoria', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa()],
      categorias: [categoriaEmprestado],
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'conta-emprestada',
          valorTotal: 30000,
          data: '2026-12-11',
          dono: LUCAS,
          categoriaId: 'cat-emprestado',
          emprestadoPara: 'pessoa-1',
        }),
        umaConta({
          id: 'conta-emprestada-cartao',
          valorTotal: 7000,
          data: '2026-12-01',
          dono: LUCAS,
          cartaoId: 'cartao-1',
          categoriaId: 'cat-emprestado',
          emprestadoPara: 'pessoa-1',
        }),
        umaConta({ id: 'conta-normal', valorTotal: 10000, data: '2026-12-11', dono: LUCAS }),
      ],
    })

    const resumo = resumoDoMes(dados, '2026-12', 'casal', '2026-12-12')
    expect(resumo.quemGastou).toEqual({ [LUCAS]: 10000 })
    expect(resumo.porCategoria).toEqual([{ categoriaId: 'cat-casa', valor: 10000 }])
  })
})

describe('resumoDoMes — juros', () => {
  it('juros do mês somam pagos a mais, ajustes de juros e juros marcados de pagar com cartão', () => {
    const dados = dadosVazios({
      config: { saldoInicial: 0, dataInicio: '2025-01-01' },
      cartoes: [umCartao()],
      contas: [
        // paga 250,00 numa conta de 241,00: 900 de juros
        umaConta({ id: 'conta-a', valorTotal: 24100, data: '2026-12-11' }),
        // no cartão, fatura de dezembro (compra antes do fechamento de 3/12)
        umaConta({ id: 'conta-b', valorTotal: 10000, data: '2026-11-20', cartaoId: 'cartao-1' }),
        // paga com cartão: 300 de juros marcados
        umaConta({ id: 'conta-c', valorTotal: 5000, data: '2026-12-05' }),
        // novembro: 200 de juros
        umaConta({ id: 'conta-e', valorTotal: 1000, data: '2026-11-10' }),
        // ano anterior: não entra no ano
        umaConta({ id: 'conta-f', valorTotal: 1000, data: '2025-12-10' }),
      ],
      ajustesFatura: [
        // banco diz 105,00: 500 de "Juros e encargos"
        umAjusteFatura({ mes: '2026-12', valorBanco: 10500, tipo: 'juros' }),
      ],
      pagamentos: [
        umPagamento({
          id: 'pag-a',
          alvo: { tipo: 'parcela', contaId: 'conta-a', indice: 1 },
          valor: 25000,
          data: '2026-12-11',
        }),
        // fatura de 105,00 paga com 106,00: mais 100 de juros
        umPagamentoDeFatura({
          id: 'pag-fatura',
          alvo: { tipo: 'fatura', cartaoId: 'cartao-1', mes: '2026-12' },
          valor: 10600,
          data: '2026-12-10',
        }),
        umPagamento({
          id: 'pag-c',
          alvo: { tipo: 'parcela', contaId: 'conta-c', indice: 1 },
          valor: 0,
          data: '2026-12-12',
          viaCartaoContaId: 'conta-d',
          jurosMarcados: 300,
        }),
        umPagamento({
          id: 'pag-e',
          alvo: { tipo: 'parcela', contaId: 'conta-e', indice: 1 },
          valor: 1200,
          data: '2026-11-10',
        }),
        umPagamento({
          id: 'pag-f',
          alvo: { tipo: 'parcela', contaId: 'conta-f', indice: 1 },
          valor: 1500,
          data: '2025-12-10',
        }),
      ],
    })

    const resumo = resumoDoMes(dados, '2026-12', 'casal', '2026-12-12')
    expect(resumo.juros).toEqual({ mes: 1800, ano: 2000 })
    expect(resumo.saiu).toBe(25000 + 10600)
  })

  it('juros do DAS pago com atraso entram no mês do pagamento', () => {
    const dados = dadosVazios({
      empresas: [umaEmpresa({ dasValor: 7690, dasDia: 20, dasDesde: '2026-12' })],
      pagamentos: [
        umPagamento({
          id: 'pag-das',
          alvo: { tipo: 'parcela', contaId: 'das:emp-1', indice: 1 },
          valor: 8000,
          data: '2026-12-28',
        }),
      ],
    })

    const resumo = resumoDoMes(dados, '2026-12', 'casal', '2026-12-28')
    expect(resumo.juros.mes).toBe(310)
    expect(resumo.saiu).toBe(8000)
  })
})

describe('resumoDoMes — visões', () => {
  function dadosDasVisoes() {
    return dadosVazios({
      cartoes: [umCartao()],
      entradas: [
        umaEntrada({ id: 'e-lucas', valor: 100000, dono: LUCAS }),
        umaEntrada({ id: 'e-yasmin', valor: 200000, dono: YASMIN }),
        umaEntrada({ id: 'e-junto', valor: 50000, dono: 'junto' }),
      ],
      contas: [
        umaConta({ id: 'c-lucas', valorTotal: 3000, dono: LUCAS }),
        umaConta({ id: 'c-yasmin', valorTotal: 5000, dono: YASMIN }),
        umaConta({ id: 'c-junto', valorTotal: 7000, dono: 'junto' }),
        // fatura de dezembro com itens do Lucas e da Yasmin
        umaConta({
          id: 'cartao-lucas',
          valorTotal: 2000,
          dono: LUCAS,
          data: '2026-11-20',
          cartaoId: 'cartao-1',
        }),
        umaConta({
          id: 'cartao-yasmin',
          valorTotal: 4000,
          dono: YASMIN,
          data: '2026-11-20',
          cartaoId: 'cartao-1',
        }),
      ],
      pagamentos: [
        umPagamento({
          id: 'p-lucas',
          alvo: { tipo: 'parcela', contaId: 'c-lucas', indice: 1 },
          valor: 3000,
        }),
        umPagamento({
          id: 'p-yasmin',
          alvo: { tipo: 'parcela', contaId: 'c-yasmin', indice: 1 },
          valor: 5000,
        }),
        umPagamento({
          id: 'p-junto',
          alvo: { tipo: 'parcela', contaId: 'c-junto', indice: 1 },
          valor: 7000,
        }),
        umPagamentoDeFatura({
          id: 'p-fatura',
          alvo: { tipo: 'fatura', cartaoId: 'cartao-1', mes: '2026-12' },
          valor: 6000,
          data: '2026-12-10',
        }),
      ],
    })
  }

  it('visão casal mostra tudo e o saldo acumulado', () => {
    const resumo = resumoDoMes(dadosDasVisoes(), '2026-12', 'casal', '2026-12-12')
    expect(resumo.entrou).toBe(350000)
    expect(resumo.saiu).toBe(21000)
    expect(resumo.saldoMes).toBe(329000)
    expect(resumo.saldoAcumulado).toBe(329000)
    expect(resumo.quemGastou).toEqual({ [LUCAS]: 5000, [YASMIN]: 9000, junto: 7000 })
  })

  it('visão Lucas mostra só entradas e gastos do Lucas', () => {
    const resumo = resumoDoMes(dadosDasVisoes(), '2026-12', LUCAS, '2026-12-12')
    expect(resumo.entrou).toBe(100000)
    expect(resumo.saiu).toBe(5000)
    expect(resumo.saldoMes).toBe(95000)
    expect(resumo.saldoAcumulado).toBeUndefined()
    expect(resumo.quemGastou).toEqual({ [LUCAS]: 5000 })
    expect(resumo.porCategoria).toEqual([{ categoriaId: 'cat-casa', valor: 5000 }])
  })

  it('visão junto só gastos junto', () => {
    const resumo = resumoDoMes(dadosDasVisoes(), '2026-12', 'junto', '2026-12-12')
    expect(resumo.entrou).toBe(50000)
    expect(resumo.saiu).toBe(7000)
    expect(resumo.saldoAcumulado).toBeUndefined()
    expect(resumo.quemGastou).toEqual({ junto: 7000 })
    expect(resumo.porCategoria).toEqual([{ categoriaId: 'cat-casa', valor: 7000 }])
  })
})

describe('resumoDoMes — críticas', () => {
  function dadosDaLuz(valorDezembro: number) {
    return dadosVazios({
      contas: [
        umaConta({
          id: 'luz',
          descricao: 'Luz',
          tipo: 'assinatura',
          valorTotal: 10000,
          data: '2026-09-15',
          categoriaId: 'cat-luz',
        }),
      ],
      excecoes: [umaExcecao({ contaId: 'luz', indice: 4, valor: valorDezembro })],
    })
  }

  it('luz 34% acima da média de 3 meses vira crítica e 15% não', () => {
    const critica = resumoDoMes(dadosDaLuz(13400), '2026-12', 'casal', '2026-12-12')
    expect(critica.criticas).toContainEqual({
      tipo: 'conta',
      id: 'luz',
      valor: 13400,
      media: 10000,
      percentual: 34,
    })
    expect(critica.criticas).toContainEqual({
      tipo: 'categoria',
      id: 'cat-luz',
      valor: 13400,
      media: 10000,
      percentual: 34,
    })

    const normal = resumoDoMes(dadosDaLuz(11500), '2026-12', 'casal', '2026-12-12')
    expect(normal.criticas).toEqual([])
  })

  it('sem mês anterior não há crítica', () => {
    const dados = dadosVazios({
      contas: [umaConta({ id: 'nova', tipo: 'assinatura', valorTotal: 9000, data: '2026-12-15' })],
    })
    expect(resumoDoMes(dados, '2026-12', 'casal', '2026-12-12').criticas).toEqual([])
  })
})

describe('saldoAcumulado', () => {
  it('saldo acumulado parte do saldo inicial', () => {
    const dados = dadosVazios({
      config: { saldoInicial: 500000, dataInicio: '2026-11-01' },
      entradas: [
        umaEntrada({ id: 'e-out', valor: 99999, data: '2026-10-20' }),
        umaEntrada({ id: 'e-nov', valor: 100000, data: '2026-11-10' }),
      ],
      contas: [umaConta({ id: 'c-dez', valorTotal: 30000, data: '2026-12-11' })],
      pagamentos: [
        umPagamento({ alvo: { tipo: 'parcela', contaId: 'c-dez', indice: 1 }, valor: 30000 }),
      ],
    })

    expect(saldoAcumulado(dados, '2026-10')).toBe(500000)
    expect(saldoAcumulado(dados, '2026-11')).toBe(600000)
    expect(saldoAcumulado(dados, '2026-12')).toBe(570000)

    const resumo = resumoDoMes(dados, '2026-12', 'casal', '2026-12-12')
    expect(resumo.saldoAcumulado).toBe(570000)
    expect(resumo.historico).toEqual([
      { mes: '2026-07', saldoMes: 0 },
      { mes: '2026-08', saldoMes: 0 },
      { mes: '2026-09', saldoMes: 0 },
      // antes de config.dataInicio: não conta no caixa
      { mes: '2026-10', saldoMes: 0 },
      { mes: '2026-11', saldoMes: 100000 },
      { mes: '2026-12', saldoMes: -30000 },
    ])
  })
})

describe('resumoDoMes — atenção', () => {
  it('DASN do ano anterior não entregue aparece em atenção a partir de janeiro', () => {
    const dados = dadosVazios({ empresas: [umaEmpresa({ dasDesde: '2026-12' })] })

    const janeiro = resumoDoMes(dados, '2027-01', 'casal', '2027-01-02')
    expect(janeiro.atencao).toContainEqual({
      tipo: 'dasn-pendente',
      id: 'emp-1:2026',
      valor: 0,
      desde: '2027-01-01',
    })

    const dezembro = resumoDoMes(dados, '2026-12', 'casal', '2026-12-31')
    expect(dezembro.atencao.filter((a) => a.tipo === 'dasn-pendente')).toEqual([])

    const entregue = resumoDoMes(
      {
        ...dados,
        entregasDasn: [
          {
            id: 'd',
            criadoEm: '2027-01-02',
            criadoPor: LUCAS,
            empresaId: 'emp-1',
            ano: 2026,
            entregueEm: '2027-01-02',
          },
        ],
      },
      '2027-01',
      'casal',
      '2027-01-02',
    )
    expect(entregue.atencao.filter((a) => a.tipo === 'dasn-pendente')).toEqual([])
  })

  it('conta vencida, fatura vencida, recebimento atrasado e devolução atrasada', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa()],
      categorias: [categoriaEmprestado],
      cartoes: [umCartao()],
      recebimentos: [umRecebimento({ dia: 5, desdeMes: '2026-12' })],
      contas: [
        umaConta({ id: 'conta-v', valorTotal: 24100, data: '2026-12-11' }),
        umaConta({ id: 'compra', valorTotal: 8000, data: '2026-12-01', cartaoId: 'cartao-1' }),
        umaConta({
          id: 'emprestada',
          valorTotal: 3000,
          data: '2026-12-02',
          dono: LUCAS,
          cartaoId: 'cartao-1',
          categoriaId: 'cat-emprestado',
          emprestadoPara: 'pessoa-1',
        }),
      ],
    })

    const resumo = resumoDoMes(dados, '2026-12', 'casal', '2026-12-20')
    expect(resumo.atencao).toEqual([
      { tipo: 'conta-vencida', id: 'conta-v:1', valor: 24100, desde: '2026-12-11' },
      { tipo: 'fatura-vencida', id: 'cartao-1:2026-12', valor: 11000, desde: '2026-12-10' },
      { tipo: 'recebimento-atrasado', id: 'rec-1:2026-12', valor: 150000, desde: '2026-12-05' },
      { tipo: 'devolucao-atrasada', id: `pessoa-1:${LUCAS}`, valor: 3000, desde: '2026-12-10' },
    ])

    const junto = resumoDoMes(dados, '2026-12', 'junto', '2026-12-20')
    expect(junto.atencao).toEqual([
      { tipo: 'conta-vencida', id: 'conta-v:1', valor: 24100, desde: '2026-12-11' },
      { tipo: 'fatura-vencida', id: 'cartao-1:2026-12', valor: 8000, desde: '2026-12-10' },
    ])
  })

  it('devolução atrasada para cada um do casal tem ids diferentes', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa()],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mov-l',
          credor: LUCAS,
          parcelas: 1,
          primeiroVencimento: '2026-12-05',
        }),
        umMovimentoDivida({
          id: 'mov-y',
          credor: YASMIN,
          parcelas: 1,
          primeiroVencimento: '2026-12-06',
        }),
      ],
    })

    const ids = resumoDoMes(dados, '2026-12', 'casal', '2026-12-20')
      .atencao.filter((a) => a.tipo === 'devolucao-atrasada')
      .map((a) => a.id)
    expect(ids).toEqual([`pessoa-1:${LUCAS}`, `pessoa-1:${YASMIN}`])
  })

  it('devolução atrasada entre o casal fica fora da visão Casal e aparece na do credor', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa()],
      movimentosDivida: [
        // Yasmin deve ao Lucas (acerto entre o casal).
        umMovimentoDivida({
          id: 'mov-casal',
          pessoaId: YASMIN,
          credor: LUCAS,
          parcelas: 1,
          primeiroVencimento: '2026-12-05',
        }),
        umMovimentoDivida({
          id: 'mov-fora',
          credor: LUCAS,
          parcelas: 1,
          primeiroVencimento: '2026-12-06',
        }),
      ],
    })
    const devolucoes = (visao: string) =>
      resumoDoMes(dados, '2026-12', visao, '2026-12-20')
        .atencao.filter((a) => a.tipo === 'devolucao-atrasada')
        .map((a) => a.id)

    expect(devolucoes('casal')).toEqual([`pessoa-1:${LUCAS}`])
    expect(devolucoes(LUCAS)).toEqual([`${YASMIN}:${LUCAS}`, `pessoa-1:${LUCAS}`])
  })
})

function somarVisoes(valores: number[]): number {
  return valores.reduce((a, b) => a + b, 0)
}

describe('resumoDoMes — visões por pessoa somam o casal', () => {
  const VISOES = [LUCAS, YASMIN, 'junto']

  it('empréstimo entre o casal é gasto de quem pegou emprestado, na competência e no caixa', () => {
    const dados = dadosVazios({
      cartoes: [umCartao({ id: 'cartao-y', dono: YASMIN })],
      contas: [
        umaConta({
          id: 'c-emp',
          valorTotal: 20000,
          dono: YASMIN,
          emprestadoPara: LUCAS,
          data: '2026-11-20',
          cartaoId: 'cartao-y',
        }),
        umaConta({ id: 'c-junto', valorTotal: 5000, data: '2026-11-20', cartaoId: 'cartao-y' }),
        umaConta({
          id: 'c-lucas',
          valorTotal: 3000,
          dono: LUCAS,
          data: '2026-11-20',
          cartaoId: 'cartao-y',
        }),
      ],
      pagamentos: [
        umPagamentoDeFatura({
          alvo: { tipo: 'fatura', cartaoId: 'cartao-y', mes: '2026-12' },
          valor: 28000,
          data: '2026-12-10',
        }),
      ],
    })

    const casal = resumoDoMes(dados, '2026-12', 'casal', '2026-12-12')
    expect(casal.quemGastou).toEqual({ [LUCAS]: 23000, junto: 5000 })
    expect(casal.saiu).toBe(28000)
    expect(resumoDoMes(dados, '2026-12', LUCAS, '2026-12-12').saiu).toBe(23000)
    expect(resumoDoMes(dados, '2026-12', YASMIN, '2026-12-12').saiu).toBe(0)
    expect(resumoDoMes(dados, '2026-12', 'junto', '2026-12-12').saiu).toBe(5000)
  })

  it('empréstimo para alguém de fora sai do caixa de quem emprestou e a devolução volta para ela', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa()],
      categorias: [categoriaEmprestado],
      cartoes: [umCartao({ id: 'cartao-y', dono: YASMIN })],
      contas: [
        umaConta({
          id: 'c-mae',
          valorTotal: 30000,
          dono: YASMIN,
          emprestadoPara: 'pessoa-1',
          categoriaId: 'cat-emprestado',
          data: '2026-12-11',
          cartaoId: 'cartao-y',
        }),
      ],
      pagamentos: [
        umPagamentoDeFatura({
          alvo: { tipo: 'fatura', cartaoId: 'cartao-y', mes: '2027-01' },
          valor: 30000,
          data: '2027-01-10',
        }),
      ],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'devolucao',
          sentido: 'devem',
          tipo: 'abatimento',
          valor: 30000,
          data: '2027-02-05',
          credor: YASMIN,
        }),
      ],
    })

    const janeiro = resumoDoMes(dados, '2027-01', YASMIN, '2027-02-10')
    expect(janeiro.saiu).toBe(30000)
    expect(janeiro.quemGastou).toEqual({})
    expect(janeiro.porCategoria).toEqual([])
    expect(resumoDoMes(dados, '2027-01', LUCAS, '2027-02-10').saiu).toBe(0)
    expect(resumoDoMes(dados, '2027-02', YASMIN, '2027-02-10').entrou).toBe(30000)
  })

  it('fatura paga antes de um lançamento: as partes são cortadas para somar o valor pago', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'c-l',
          valorTotal: 6000,
          dono: LUCAS,
          data: '2026-11-20',
          cartaoId: 'cartao-1',
        }),
        umaConta({ id: 'c-j', valorTotal: 4000, data: '2026-11-20', cartaoId: 'cartao-1' }),
        // lançada depois do pagamento
        umaConta({
          id: 'c-y',
          valorTotal: 5000,
          dono: YASMIN,
          data: '2026-11-21',
          cartaoId: 'cartao-1',
        }),
      ],
      pagamentos: [
        umPagamentoDeFatura({
          alvo: { tipo: 'fatura', cartaoId: 'cartao-1', mes: '2026-12' },
          valor: 10000,
          data: '2026-12-10',
        }),
      ],
    })

    const saiu = (visao: string) => resumoDoMes(dados, '2026-12', visao, '2026-12-12').saiu
    expect(saiu('casal')).toBe(10000)
    expect(saiu(LUCAS)).toBe(4000)
    expect(saiu('junto')).toBe(2667)
    expect(saiu(YASMIN)).toBe(3333)
  })

  it('as três visões somam o casal', () => {
    const dados = dadosVazios({
      pessoas: [umaPessoa()],
      categorias: [categoriaEmprestado],
      cartoes: [umCartao({ id: 'cartao-y', dono: YASMIN })],
      contas: [
        // fatura de dezembro do cartão da Yasmin
        umaConta({
          id: 'c1',
          valorTotal: 20000,
          dono: YASMIN,
          emprestadoPara: LUCAS,
          data: '2026-11-20',
          cartaoId: 'cartao-y',
        }),
        umaConta({ id: 'c2', valorTotal: 5000, data: '2026-11-20', cartaoId: 'cartao-y' }),
        umaConta({
          id: 'c3',
          valorTotal: 3000,
          dono: LUCAS,
          data: '2026-11-20',
          cartaoId: 'cartao-y',
        }),
        umaConta({
          id: 'c4',
          valorTotal: 4000,
          dono: YASMIN,
          emprestadoPara: 'pessoa-1',
          categoriaId: 'cat-emprestado',
          data: '2026-11-20',
          cartaoId: 'cartao-y',
        }),
        // fora do cartão
        umaConta({
          id: 'n1',
          valorTotal: 10000,
          dono: YASMIN,
          emprestadoPara: LUCAS,
          data: '2026-12-05',
        }),
        umaConta({
          id: 'n2',
          valorTotal: 6000,
          dono: LUCAS,
          emprestadoPara: 'pessoa-1',
          categoriaId: 'cat-emprestado',
          data: '2026-12-06',
        }),
        umaConta({ id: 'n3', valorTotal: 8000, data: '2026-12-08' }),
        umaConta({ id: 'n4', valorTotal: 5000, dono: YASMIN, data: '2026-12-09' }),
      ],
      ajustesFatura: [
        // ajuste "Outros": 2000 a mais, do dono do cartão
        umAjusteFatura({ cartaoId: 'cartao-y', mes: '2026-12', valorBanco: 34000, tipo: 'outros' }),
      ],
      pagamentos: [
        // 500 de juros sobre o total de 34000
        umPagamentoDeFatura({
          id: 'pf',
          alvo: { tipo: 'fatura', cartaoId: 'cartao-y', mes: '2026-12' },
          valor: 34500,
          data: '2026-12-10',
        }),
        umPagamento({
          id: 'p1',
          alvo: { tipo: 'parcela', contaId: 'n1', indice: 1 },
          valor: 10000,
          data: '2026-12-05',
        }),
        umPagamento({
          id: 'p2',
          alvo: { tipo: 'parcela', contaId: 'n2', indice: 1 },
          valor: 6000,
          data: '2026-12-06',
        }),
        umPagamento({
          id: 'p3',
          alvo: { tipo: 'parcela', contaId: 'n3', indice: 1 },
          valor: 8300,
          data: '2026-12-08',
        }),
        umPagamento({
          id: 'p4',
          alvo: { tipo: 'parcela', contaId: 'n4', indice: 1 },
          valor: 0,
          data: '2026-12-09',
          viaCartaoContaId: 'gerada',
          jurosMarcados: 200,
        }),
      ],
      entradas: [
        umaEntrada({ id: 'el', valor: 100000, dono: LUCAS }),
        umaEntrada({ id: 'ey', valor: 80000, dono: YASMIN }),
        umaEntrada({ id: 'ej', valor: 10000, dono: 'junto' }),
      ],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'dev',
          sentido: 'devem',
          tipo: 'abatimento',
          valor: 2000,
          data: '2026-12-15',
          credor: YASMIN,
        }),
        umMovimentoDivida({
          id: 'aba',
          sentido: 'devemos',
          tipo: 'abatimento',
          valor: 1500,
          data: '2026-12-16',
          credor: LUCAS,
        }),
      ],
    })

    const r = (visao: string) => resumoDoMes(dados, '2026-12', visao, '2026-12-20')
    const casal = r('casal')
    const visoes = VISOES.map(r)

    expect(casal.saiu).toBe(60300)
    expect(casal.entrou).toBe(192000)
    expect(casal.juros.mes).toBe(1000)
    expect(visoes.map((v) => v.saiu)).toEqual([40500, 6500, 13300])
    expect(visoes.map((v) => v.entrou)).toEqual([100000, 82000, 10000])
    expect(visoes.map((v) => v.juros.mes)).toEqual([0, 700, 300])
    expect(somarVisoes(visoes.map((v) => v.saiu))).toBe(casal.saiu)
    expect(somarVisoes(visoes.map((v) => v.entrou))).toBe(casal.entrou)
    expect(somarVisoes(visoes.map((v) => v.juros.mes))).toBe(casal.juros.mes)
    expect(casal.quemGastou).toEqual({ [LUCAS]: 34500, [YASMIN]: 2000, junto: 13000 })
  })

  it('fatura fechada a vencer aparece em atenção', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({ id: 'compra', valorTotal: 8000, data: '2026-12-01', cartaoId: 'cartao-1' }),
      ],
    })

    expect(resumoDoMes(dados, '2026-12', 'casal', '2026-12-05').atencao).toEqual([
      { tipo: 'fatura-a-vencer', id: 'cartao-1:2026-12', valor: 8000, desde: '2026-12-10' },
    ])
    expect(resumoDoMes(dados, '2026-12', 'junto', '2026-12-05').atencao).toHaveLength(1)
    expect(resumoDoMes(dados, '2026-12', LUCAS, '2026-12-05').atencao).toEqual([])
    // ainda aberta (antes do fechamento)
    expect(resumoDoMes(dados, '2026-12', 'casal', '2026-12-02').atencao).toEqual([])
  })

  it('caixa só conta movimentos a partir de config.dataInicio', () => {
    const dados = dadosVazios({
      config: { saldoInicial: 100000, dataInicio: '2026-12-10' },
      entradas: [
        umaEntrada({ id: 'antes', valor: 50000, data: '2026-12-03' }),
        umaEntrada({ id: 'depois', valor: 20000, data: '2026-12-15' }),
      ],
    })

    const resumo = resumoDoMes(dados, '2026-12', 'casal', '2026-12-20')
    expect(resumo.entrou).toBe(20000)
    expect(resumo.saldoAcumulado).toBe(120000)
    expect(saldoAcumulado(dados, '2026-12')).toBe(120000)
  })

  it('abatimento de dívida é gasto na categoria Dívidas de quem deve', () => {
    const abatimento = umMovimentoDivida({
      id: 'aba',
      sentido: 'devemos',
      tipo: 'abatimento',
      valor: 10000,
      data: '2026-12-10',
      credor: LUCAS,
    })
    const comCategoria = dadosVazios({
      pessoas: [umaPessoa()],
      categorias: [umaCategoria({ id: 'cat-dividas', nome: 'Dívidas', fixa: 'dividas' })],
      movimentosDivida: [abatimento],
    })

    const resumo = resumoDoMes(comCategoria, '2026-12', 'casal', '2026-12-12')
    expect(resumo.quemGastou).toEqual({ [LUCAS]: 10000 })
    expect(resumo.porCategoria).toEqual([{ categoriaId: 'cat-dividas', valor: 10000 }])
    expect(resumoDoMes(comCategoria, '2026-12', YASMIN, '2026-12-12').quemGastou).toEqual({})

    const semCategoria = dadosVazios({ pessoas: [umaPessoa()], movimentosDivida: [abatimento] })
    expect(resumoDoMes(semCategoria, '2026-12', 'casal', '2026-12-12').porCategoria).toEqual([
      { categoriaId: 'dividas', valor: 10000 },
    ])
  })
})
