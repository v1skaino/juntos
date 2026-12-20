import { describe, expect, it } from 'vitest'
import {
  diferencaDoAjuste,
  faturaAtual,
  faturaDoMes,
  jurosDoPagamento,
  limiteDoCartao,
  validarAjuste,
  validarPagamentoFatura,
} from '@/shared/domain/contas/faturas'
import {
  dadosVazios,
  umAjusteFatura,
  umaCategoria,
  umaConta,
  umaPessoa,
  umCartao,
  umPagamentoDeFatura,
} from '@/test/shared/domain/contas/dados-de-teste'

// Cartão padrão: fecha dia 3, vence dia 10. Compra em '2026-12-01' (antes do
// fechamento) cai na fatura de mês '2026-12' (fechamento 2026-12-03,
// vencimento 2026-12-10).

describe('faturaDoMes — status', () => {
  it('aberta antes do fechamento', () => {
    const dados = dadosVazios({ cartoes: [umCartao()] })
    const fatura = faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-01')
    expect(fatura.status).toBe('aberta')
  })

  it('fechada do fechamento até o vencimento', () => {
    const dados = dadosVazios({ cartoes: [umCartao()] })
    expect(faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-03').status).toBe('fechada')
    expect(faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-10').status).toBe('fechada')
  })

  it('vencida depois do vencimento', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [umaConta({ cartaoId: 'cartao-1', valorTotal: 10000, data: '2026-12-01' })],
    })
    const fatura = faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-11')
    expect(fatura.status).toBe('vencida')
  })

  it('paga com pagamento, mesmo antes do vencimento', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      pagamentos: [umPagamentoDeFatura({ valor: 0 })],
    })
    const fatura = faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-01')
    expect(fatura.status).toBe('paga')
    expect(fatura.pagamento?.id).toBe('pagamento-1')
  })
})

describe('faturaDoMes — ajuste', () => {
  it('ajuste de R$ 9.000 sobre R$ 5.000 lançados cria Outros de R$ 4.000', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'compra-1',
          cartaoId: 'cartao-1',
          valorTotal: 500000,
          data: '2026-12-01',
        }),
      ],
      ajustesFatura: [umAjusteFatura({ valorBanco: 900000, tipo: 'outros' })],
    })
    const fatura = faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-01')
    expect(fatura.somaLancada).toBe(500000)
    expect(fatura.ajuste).toEqual({ tipo: 'outros', valor: 400000 })
    expect(fatura.total).toBe(900000)
  })

  it('a diferença usa a categoria Outros de gasto, nunca a de entrada', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      categorias: [
        umaCategoria({ id: 'outros-entrada', nome: 'Outros', tipo: 'entrada', fixa: 'outros' }),
        umaCategoria({ id: 'outros-gasto', nome: 'Outros', tipo: 'gasto', fixa: 'outros' }),
      ],
      ajustesFatura: [umAjusteFatura({ valorBanco: 900000, tipo: 'outros' })],
    })
    const fatura = faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-01')
    const item = fatura.itens.find((i) => i.tipoItem === 'ajuste')
    expect(item?.conta.categoriaId).toBe('outros-gasto')
  })

  it('lançar compra depois do ajuste reduz Outros para R$ 3.000 e o total continua R$ 9.000', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'compra-1',
          cartaoId: 'cartao-1',
          valorTotal: 500000,
          data: '2026-12-01',
        }),
        umaConta({
          id: 'compra-2',
          cartaoId: 'cartao-1',
          valorTotal: 100000,
          data: '2026-12-02',
          criadoEm: '2026-12-05',
        }),
      ],
      ajustesFatura: [umAjusteFatura({ valorBanco: 900000, tipo: 'outros' })],
    })
    const fatura = faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-01')
    expect(fatura.somaLancada).toBe(600000)
    expect(fatura.ajuste).toEqual({ tipo: 'outros', valor: 300000 })
    expect(fatura.total).toBe(900000)
  })

  it('lançamentos acima do ajuste zeram Outros e o total vira a soma', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'compra-1',
          cartaoId: 'cartao-1',
          valorTotal: 500000,
          data: '2026-12-01',
        }),
        umaConta({
          id: 'compra-2',
          cartaoId: 'cartao-1',
          valorTotal: 450000,
          data: '2026-12-02',
        }),
      ],
      ajustesFatura: [umAjusteFatura({ valorBanco: 900000, tipo: 'outros' })],
    })
    const fatura = faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-01')
    expect(fatura.somaLancada).toBe(950000)
    expect(fatura.ajuste).toEqual({ tipo: 'outros', valor: 0 })
    expect(fatura.total).toBe(950000)
    expect(fatura.itens.some((i) => i.tipoItem === 'ajuste')).toBe(false)
  })

  it('ajuste do tipo juros entra em juros da fatura', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'compra-1',
          cartaoId: 'cartao-1',
          valorTotal: 500000,
          data: '2026-12-01',
        }),
      ],
      ajustesFatura: [umAjusteFatura({ valorBanco: 550000, tipo: 'juros' })],
    })
    const fatura = faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-01')
    expect(fatura.ajuste).toEqual({ tipo: 'juros', valor: 50000 })
    expect(fatura.juros).toBe(50000)
  })

  it('ajuste apagado deixa a fatura só com o lançado', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'compra-1',
          cartaoId: 'cartao-1',
          valorTotal: 500000,
          data: '2026-12-01',
        }),
      ],
      ajustesFatura: [
        umAjusteFatura({ valorBanco: 900000, tipo: 'outros', apagadoEm: '2026-12-06' }),
      ],
    })
    const fatura = faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-01')
    expect(fatura.ajuste).toBeUndefined()
    expect(fatura.total).toBe(500000)
    expect(fatura.itens.some((i) => i.tipoItem === 'ajuste')).toBe(false)
  })

  it('apagar o ajuste mais novo volta para o anterior', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'compra-1',
          cartaoId: 'cartao-1',
          valorTotal: 500000,
          data: '2026-12-01',
        }),
      ],
      ajustesFatura: [
        umAjusteFatura({
          id: 'ajuste-antigo',
          valorBanco: 550000,
          tipo: 'outros',
          criadoEm: '2026-12-02',
        }),
        umAjusteFatura({
          id: 'ajuste-novo',
          valorBanco: 900000,
          tipo: 'outros',
          criadoEm: '2026-12-06',
          apagadoEm: '2026-12-07',
        }),
      ],
    })
    const fatura = faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-01')
    expect(fatura.ajuste).toEqual({ tipo: 'outros', valor: 50000 })
    expect(fatura.total).toBe(550000)
  })
})

describe('faturaDoMes — pagamento e estorno', () => {
  it('fatura paga e compra lançada depois: continua paga e não gera desconto', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'compra-1',
          cartaoId: 'cartao-1',
          valorTotal: 500000,
          data: '2026-12-01',
        }),
        umaConta({
          id: 'compra-2',
          cartaoId: 'cartao-1',
          valorTotal: 100000,
          data: '2026-12-02',
          criadoEm: '2026-12-20',
        }),
      ],
      pagamentos: [umPagamentoDeFatura({ valor: 500000, criadoEm: '2026-12-10' })],
    })
    const fatura = faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-25')
    expect(fatura.status).toBe('paga')
    expect(fatura.total).toBe(600000)
    expect(fatura.juros).toBe(0)
  })

  it('estorno reduz o total', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'compra-1',
          cartaoId: 'cartao-1',
          valorTotal: 500000,
          data: '2026-12-01',
        }),
        umaConta({
          id: 'estorno-1',
          cartaoId: 'cartao-1',
          valorTotal: -50000,
          data: '2026-12-02',
        }),
      ],
    })
    const fatura = faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-01')
    expect(fatura.somaLancada).toBe(450000)
    expect(fatura.total).toBe(450000)
    const estorno = fatura.itens.find((i) => i.contaId === 'estorno-1')
    expect(estorno?.tipoItem).toBe('estorno')
  })
})

describe('limiteDoCartao', () => {
  it('compra de R$ 3.000 em 10x ocupa R$ 3.000 e libera R$ 300 por fatura paga', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'compra-1',
          tipo: 'parcelada',
          cartaoId: 'cartao-1',
          valorTotal: 300000,
          parcelas: 10,
          data: '2026-12-01',
        }),
      ],
    })
    const antes = limiteDoCartao(dados, 'cartao-1', '2026-12-01')
    expect(antes.usado).toBe(300000)
    expect(antes.disponivel).toBe(500000 - 300000)

    const comPagamento = { ...dados, pagamentos: [umPagamentoDeFatura({ valor: 30000 })] }
    const depois = limiteDoCartao(comPagamento, 'cartao-1', '2026-12-01')
    expect(depois.usado).toBe(270000)
  })

  it('emprestado para Mãe aparece em emprestadoPorPessoa', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'compra-1',
          cartaoId: 'cartao-1',
          valorTotal: 100000,
          data: '2026-12-01',
          emprestadoPara: 'mae-1',
        }),
      ],
    })
    const limite = limiteDoCartao(dados, 'cartao-1', '2026-12-01')
    expect(limite.emprestadoPorPessoa['mae-1']).toBe(100000)
  })
})

describe('validarPagamentoFatura', () => {
  it('pagar fatura abaixo do total é recusado com a mensagem', () => {
    const resultado = validarPagamentoFatura(900000, 800000)
    expect(resultado).toEqual({
      ok: false,
      mensagem: 'O valor pago não pode ser menor que o total da fatura (R$ 9.000,00).',
    })
  })

  it('aceita valor igual ou maior que o total', () => {
    expect(validarPagamentoFatura(900000, 900000)).toEqual({ ok: true })
    expect(validarPagamentoFatura(900000, 950000)).toEqual({ ok: true })
  })
})

describe('validarAjuste', () => {
  it('recusa valor do banco menor que a soma lançada', () => {
    const resultado = validarAjuste(500000, 400000)
    expect(resultado).toEqual({
      ok: false,
      mensagem: 'O valor não pode ser menor que o que já foi lançado (R$ 5.000,00).',
    })
  })

  it('aceita valor igual ou maior que a soma lançada', () => {
    expect(validarAjuste(500000, 500000)).toEqual({ ok: true })
    expect(validarAjuste(500000, 900000)).toEqual({ ok: true })
  })
})

describe('faturaDoMes — por dono e por empréstimo', () => {
  function dadosComEmprestimos() {
    return dadosVazios({
      cartoes: [umCartao({ dono: 'yasmin@x.com' })],
      pessoas: [umaPessoa({ id: 'mae-1', nome: 'Mãe' })],
      contas: [
        umaConta({
          id: 'para-lucas',
          cartaoId: 'cartao-1',
          valorTotal: 30000,
          data: '2026-12-01',
          dono: 'yasmin@x.com',
          emprestadoPara: 'lucas@x.com',
        }),
        umaConta({
          id: 'para-mae',
          cartaoId: 'cartao-1',
          valorTotal: 20000,
          data: '2026-12-01',
          dono: 'yasmin@x.com',
          emprestadoPara: 'mae-1',
        }),
        umaConta({
          id: 'do-casal',
          cartaoId: 'cartao-1',
          valorTotal: 10000,
          data: '2026-12-01',
          dono: 'junto',
        }),
      ],
    })
  }

  it('porDono põe a compra emprestada ao Lucas no Lucas', () => {
    const fatura = faturaDoMes(dadosComEmprestimos(), 'cartao-1', '2026-12', '2026-12-01')
    expect(fatura.porDono).toEqual({ 'lucas@x.com': 30000, junto: 10000 })
  })

  it('emprestado para fora continua fora de porDono e vai para porEmprestimo', () => {
    const fatura = faturaDoMes(dadosComEmprestimos(), 'cartao-1', '2026-12', '2026-12-01')
    expect(fatura.porEmprestimo).toEqual({ 'mae-1': 20000 })
  })

  it('porDono + porEmprestimo somam o total da fatura', () => {
    const fatura = faturaDoMes(dadosComEmprestimos(), 'cartao-1', '2026-12', '2026-12-01')
    const soma = [...Object.values(fatura.porDono), ...Object.values(fatura.porEmprestimo)].reduce(
      (a, b) => a + b,
      0,
    )
    expect(soma).toBe(fatura.total)
  })
})

describe('limiteDoCartao — ajuste da fatura', () => {
  it('ajuste Outros de fatura aberta ocupa limite', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({ id: 'compra-1', cartaoId: 'cartao-1', valorTotal: 100000, data: '2026-12-01' }),
      ],
      ajustesFatura: [umAjusteFatura({ valorBanco: 125000, tipo: 'outros' })],
    })
    const limite = limiteDoCartao(dados, 'cartao-1', '2026-12-01')
    expect(limite.usado).toBe(125000)
    expect(limite.disponivel).toBe(500000 - 125000)
  })

  it('ajuste de fatura paga não ocupa limite', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      ajustesFatura: [umAjusteFatura({ valorBanco: 25000, tipo: 'juros' })],
      pagamentos: [umPagamentoDeFatura({ valor: 25000 })],
    })
    expect(limiteDoCartao(dados, 'cartao-1', '2026-12-01').usado).toBe(0)
  })

  it('o ajuste não entra em emprestadoPorPessoa', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      ajustesFatura: [umAjusteFatura({ valorBanco: 25000 })],
    })
    expect(limiteDoCartao(dados, 'cartao-1', '2026-12-01').emprestadoPorPessoa).toEqual({})
  })
})

describe('diferencaDoAjuste e jurosDoPagamento', () => {
  it('diferença é o valor do banco menos o lançado, nunca negativa', () => {
    expect(diferencaDoAjuste(223000, 248000)).toBe(25000)
    expect(diferencaDoAjuste(223000, 200000)).toBe(0)
  })

  it('juros é o que passou do total, nunca negativo', () => {
    expect(jurosDoPagamento(248000, 251240)).toBe(3240)
    expect(jurosDoPagamento(248000, 248000)).toBe(0)
    expect(jurosDoPagamento(248000, 240000)).toBe(0)
  })
})

describe('faturaDoMes — fatura zerada', () => {
  it('fatura sem nada depois do vencimento nunca fica vencida', () => {
    const dados = dadosVazios({ cartoes: [umCartao()] })
    expect(faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-19').status).toBe('fechada')
  })

  it('fatura só com estorno depois do vencimento não fica vencida', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [umaConta({ cartaoId: 'cartao-1', valorTotal: -5000, data: '2026-12-01' })],
    })
    expect(faturaDoMes(dados, 'cartao-1', '2026-12', '2026-12-19').status).toBe('fechada')
  })
})

// Hoje 19/12/2026; o cartão fecha dia 3 e vence dia 10.
describe('faturaAtual', () => {
  it('sem fatura vencida, é a primeira que ainda não venceu (janeiro, aberta)', () => {
    const dados = dadosVazios({ cartoes: [umCartao()] })
    const fatura = faturaAtual(dados, 'cartao-1', '2026-12-19')
    expect(fatura.mes).toBe('2027-01')
    expect(fatura.status).toBe('aberta')
  })

  it('dezembro vencida e sem pagar tem prioridade', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [umaConta({ cartaoId: 'cartao-1', valorTotal: 10000, data: '2026-12-01' })],
    })
    const fatura = faturaAtual(dados, 'cartao-1', '2026-12-19')
    expect(fatura.mes).toBe('2026-12')
    expect(fatura.status).toBe('vencida')
  })

  it('a vencida mais antiga vem primeiro', () => {
    const dados = dadosVazios({
      config: { saldoInicial: 0, dataInicio: '2026-10-01' },
      cartoes: [umCartao()],
      contas: [
        umaConta({ id: 'a', cartaoId: 'cartao-1', valorTotal: 10000, data: '2026-10-01' }),
        umaConta({ id: 'b', cartaoId: 'cartao-1', valorTotal: 10000, data: '2026-12-01' }),
      ],
    })
    expect(faturaAtual(dados, 'cartao-1', '2026-12-19').mes).toBe('2026-10')
  })

  it('dezembro paga não prende a lista: vai para janeiro', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [umaConta({ cartaoId: 'cartao-1', valorTotal: 10000, data: '2026-12-01' })],
      pagamentos: [umPagamentoDeFatura({ valor: 10000 })],
    })
    expect(faturaAtual(dados, 'cartao-1', '2026-12-19').mes).toBe('2027-01')
  })

  it('vencida de antes do início das contas não conta', () => {
    const dados = dadosVazios({
      config: { saldoInicial: 0, dataInicio: '2026-12-15' },
      cartoes: [umCartao()],
      contas: [
        umaConta({ cartaoId: 'cartao-1', valorTotal: 10000, data: '2026-12-01', jaPagas: 0 }),
      ],
    })
    expect(faturaAtual(dados, 'cartao-1', '2026-12-19').mes).toBe('2027-01')
  })

  it('no dia do vencimento ainda é a do mês (fechada)', () => {
    const dados = dadosVazios({ cartoes: [umCartao()] })
    const fatura = faturaAtual(dados, 'cartao-1', '2026-12-10')
    expect(fatura.mes).toBe('2026-12')
    expect(fatura.status).toBe('fechada')
  })
})

describe('limiteDoCartao — ajuste antes do início', () => {
  it('ajuste de fatura que venceu antes do início das contas não ocupa limite', () => {
    const dados = dadosVazios({
      config: { saldoInicial: 0, dataInicio: '2026-12-15' },
      cartoes: [umCartao()],
      ajustesFatura: [umAjusteFatura({ mes: '2026-12', valorBanco: 25000 })],
    })
    expect(limiteDoCartao(dados, 'cartao-1', '2026-12-19').usado).toBe(0)
  })
})
