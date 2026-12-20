import { describe, expect, it } from 'vitest'
import {
  contaDoDas,
  ocorrenciasDoMes,
  parcelasDaConta,
  pausadoNoMes,
  pausarRecebimento,
  recebimentosDoMes,
  retomarRecebimento,
} from '@/shared/domain/contas/ocorrencias'
import type { ExcecaoParcela } from '@/shared/domain/contas/types'
import {
  dadosVazios,
  umaCategoria,
  umaConta,
  umaEmpresa,
  umCartao,
  umRecebimento,
} from '@/test/shared/domain/contas/dados-de-teste'

function umaExcecao(mudancas: Partial<ExcecaoParcela>): ExcecaoParcela {
  return {
    id: 'exc-1',
    criadoEm: '2026-12-05',
    criadoPor: 'lucas@x.com',
    contaId: 'conta-1',
    indice: 1,
    ...mudancas,
  }
}

describe('parcelasDaConta', () => {
  it('parcelada de R$ 100 em 3x no cartão fecha 3 vence 10 comprada 11/12 cai em jan, fev e mar com 3334/3333/3333', () => {
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 10000,
      parcelas: 3,
      data: '2026-12-11',
      cartaoId: 'cartao-1',
    })
    const dados = dadosVazios({ cartoes: [umCartao()], contas: [conta] })

    expect(parcelasDaConta(conta, dados, '2030-01')).toEqual([
      {
        contaId: 'conta-1',
        indice: 1,
        total: 3,
        valor: 3334,
        vencimento: '2027-01-10',
        mesCompetencia: '2027-01',
        cartaoId: 'cartao-1',
        mesFatura: '2027-01',
        anteriorAoInicio: false,
      },
      {
        contaId: 'conta-1',
        indice: 2,
        total: 3,
        valor: 3333,
        vencimento: '2027-02-10',
        mesCompetencia: '2027-02',
        cartaoId: 'cartao-1',
        mesFatura: '2027-02',
        anteriorAoInicio: false,
      },
      {
        contaId: 'conta-1',
        indice: 3,
        total: 3,
        valor: 3333,
        vencimento: '2027-03-10',
        mesCompetencia: '2027-03',
        cartaoId: 'cartao-1',
        mesFatura: '2027-03',
        anteriorAoInicio: false,
      },
    ])
  })

  it('sem cartão, 1ª em 31/01 e seguintes em 28/02 e 31/03', () => {
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 30000,
      parcelas: 3,
      data: '2027-01-31',
    })
    const parcelas = parcelasDaConta(conta, dadosVazios({ contas: [conta] }), '2030-01')

    expect(parcelas.map((p) => [p.vencimento, p.mesCompetencia])).toEqual([
      ['2027-01-31', '2027-01'],
      ['2027-02-28', '2027-02'],
      ['2027-03-31', '2027-03'],
    ])
    expect(parcelas[0]).not.toHaveProperty('cartaoId')
    expect(parcelas[0]).not.toHaveProperty('mesFatura')
  })

  it('usa valoresParcelas quando informados', () => {
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 10000,
      parcelas: 2,
      valoresParcelas: [6000, 4000],
      data: '2027-01-10',
    })
    const parcelas = parcelasDaConta(conta, dadosVazios({ contas: [conta] }), '2030-01')

    expect(parcelas.map((p) => p.valor)).toEqual([6000, 4000])
  })

  it('assinatura gera um mês por vez até o fim da regra', () => {
    const conta = umaConta({
      tipo: 'assinatura',
      valorTotal: 5590,
      parcelas: 1,
      data: '2027-01-15',
      ateMes: '2027-04',
    })
    const dados = dadosVazios({ contas: [conta] })

    const ateRegra = parcelasDaConta(conta, dados, '2030-01')
    expect(ateRegra.map((p) => [p.indice, p.total, p.valor, p.vencimento])).toEqual([
      [1, null, 5590, '2027-01-15'],
      [2, null, 5590, '2027-02-15'],
      [3, null, 5590, '2027-03-15'],
      [4, null, 5590, '2027-04-15'],
    ])

    const ateParametro = parcelasDaConta(conta, dados, '2027-02')
    expect(ateParametro.map((p) => p.mesCompetencia)).toEqual(['2027-01', '2027-02'])
  })

  it('assinatura no cartão segue as faturas seguintes', () => {
    const conta = umaConta({
      tipo: 'assinatura',
      valorTotal: 3990,
      data: '2026-12-11',
      cartaoId: 'cartao-1',
    })
    const dados = dadosVazios({ cartoes: [umCartao()], contas: [conta] })

    expect(parcelasDaConta(conta, dados, '2027-02').map((p) => p.mesFatura)).toEqual([
      '2027-01',
      '2027-02',
    ])
  })

  it('jaPagas 4 de 10 marca 1–4 como anteriorAoInicio', () => {
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 100000,
      parcelas: 10,
      jaPagas: 4,
      data: '2027-01-10',
    })
    const parcelas = parcelasDaConta(conta, dadosVazios({ contas: [conta] }), '2030-01')

    expect(parcelas.map((p) => p.anteriorAoInicio)).toEqual([
      true,
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
    ])
  })

  it('parcela antes de dataInicio é anteriorAoInicio', () => {
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 30000,
      parcelas: 3,
      data: '2026-11-10',
    })
    const dados = dadosVazios({
      config: { saldoInicial: 0, dataInicio: '2026-12-01' },
      contas: [conta],
    })

    expect(parcelasDaConta(conta, dados, '2030-01').map((p) => p.anteriorAoInicio)).toEqual([
      true,
      false,
      false,
    ])
  })

  it('exceção de valor só muda aquela parcela', () => {
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 30000,
      parcelas: 3,
      data: '2027-01-10',
    })
    const dados = dadosVazios({
      contas: [conta],
      excecoes: [umaExcecao({ indice: 2, valor: 12345 })],
    })

    expect(parcelasDaConta(conta, dados, '2030-01').map((p) => p.valor)).toEqual([
      10000, 12345, 10000,
    ])
  })

  it('exceção de vencimento muda a data e o mês de competência', () => {
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 30000,
      parcelas: 3,
      data: '2027-01-10',
    })
    const dados = dadosVazios({
      contas: [conta],
      excecoes: [umaExcecao({ indice: 2, vencimento: '2027-03-01' })],
    })
    const segunda = parcelasDaConta(conta, dados, '2030-01')[1]

    expect([segunda.vencimento, segunda.mesCompetencia]).toEqual(['2027-03-01', '2027-03'])
  })

  it('exceção de mesFatura move a parcela para outra fatura', () => {
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 30000,
      parcelas: 3,
      data: '2026-12-11',
      cartaoId: 'cartao-1',
    })
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [conta],
      excecoes: [umaExcecao({ indice: 1, mesFatura: '2027-02' })],
    })
    const primeira = parcelasDaConta(conta, dados, '2030-01')[0]

    expect([primeira.mesFatura, primeira.mesCompetencia, primeira.vencimento]).toEqual([
      '2027-02',
      '2027-02',
      '2027-02-10',
    ])
  })

  it('exceção removida some da lista', () => {
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 30000,
      parcelas: 3,
      data: '2027-01-10',
    })
    const dados = dadosVazios({
      contas: [conta],
      excecoes: [umaExcecao({ indice: 2, removida: true })],
    })

    expect(parcelasDaConta(conta, dados, '2030-01').map((p) => p.indice)).toEqual([1, 3])
  })

  it('ignora exceção apagada', () => {
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 30000,
      parcelas: 3,
      data: '2027-01-10',
    })
    const dados = dadosVazios({
      contas: [conta],
      excecoes: [umaExcecao({ indice: 2, removida: true, apagadoEm: '2026-12-06' })],
    })

    expect(parcelasDaConta(conta, dados, '2030-01')).toHaveLength(3)
  })

  it('parcelada com ateMes para no mês da regra', () => {
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 30000,
      parcelas: 3,
      data: '2027-01-10',
      ateMes: '2027-02',
    })

    expect(parcelasDaConta(conta, dadosVazios({ contas: [conta] }), '2030-01')).toHaveLength(2)
  })

  it('conta apagada não gera parcelas', () => {
    const conta = umaConta({ apagadoEm: '2026-12-02' })

    expect(parcelasDaConta(conta, dadosVazios({ contas: [conta] }), '2030-01')).toEqual([])
  })
})

describe('ocorrenciasDoMes', () => {
  it('junta as parcelas de todas as contas que caem no mês', () => {
    const dados = dadosVazios({
      cartoes: [umCartao()],
      contas: [
        umaConta({
          id: 'a',
          tipo: 'parcelada',
          valorTotal: 10000,
          parcelas: 3,
          cartaoId: 'cartao-1',
        }),
        umaConta({ id: 'b', data: '2027-02-10' }),
        umaConta({ id: 'c', data: '2027-01-20', apagadoEm: '2026-12-03' }),
      ],
    })

    expect(ocorrenciasDoMes(dados, '2027-02').map((p) => [p.contaId, p.indice])).toEqual([
      ['a', 2],
      ['b', 1],
    ])
  })

  it('DAS da empresa aparece todo mês desde dasDesde', () => {
    const dados = dadosVazios({
      categorias: [umaCategoria({ id: 'cat-imp', nome: 'Impostos', fixa: 'impostos' })],
      empresas: [umaEmpresa({ dasDesde: '2027-01', dasDia: 31, dasValor: 7690 })],
    })

    expect(ocorrenciasDoMes(dados, '2026-12')).toEqual([])
    expect(ocorrenciasDoMes(dados, '2027-01')).toEqual([
      {
        contaId: 'das:emp-1',
        indice: 1,
        total: null,
        valor: 7690,
        vencimento: '2027-01-31',
        mesCompetencia: '2027-01',
        anteriorAoInicio: false,
      },
    ])
    expect(ocorrenciasDoMes(dados, '2027-02')[0]).toMatchObject({
      contaId: 'das:emp-1',
      indice: 2,
      vencimento: '2027-02-28',
    })
  })

  it('DAS de empresa apagada não aparece', () => {
    const dados = dadosVazios({ empresas: [umaEmpresa({ apagadoEm: '2026-12-02' })] })

    expect(ocorrenciasDoMes(dados, '2027-01')).toEqual([])
  })
})

describe('contaDoDas', () => {
  it('é uma assinatura de impostos com o dono da empresa', () => {
    const conta = contaDoDas(umaEmpresa(), [
      umaCategoria({ id: 'cat-imp', nome: 'Impostos', fixa: 'impostos' }),
    ])

    expect(conta).toMatchObject({
      id: 'das:emp-1',
      tipo: 'assinatura',
      valorTotal: 7690,
      data: '2026-12-20',
      dono: 'lucas@x.com',
      categoriaId: 'cat-imp',
      empresaId: 'emp-1',
      jaPagas: 0,
    })
  })

  it('sem categoria fixa de impostos usa o id "impostos"', () => {
    expect(contaDoDas(umaEmpresa(), []).categoriaId).toBe('impostos')
  })
})

describe('recebimentosDoMes', () => {
  it('aparece todo mês desde desdeMes no dia ajustado, com a entrada do mês', () => {
    const recebimento = umRecebimento({ dia: 31, desdeMes: '2027-01' })
    const entrada = {
      id: 'ent-1',
      criadoEm: '2027-02-27',
      criadoPor: 'lucas@x.com',
      descricao: 'Cliente X',
      valor: 150000,
      data: '2027-02-27',
      dono: 'lucas@x.com',
      categoriaId: 'cat-salario',
      recebimentoId: 'rec-1',
      mesRecebimento: '2027-02',
    }
    const dados = dadosVazios({ recebimentos: [recebimento], entradas: [entrada] })

    expect(recebimentosDoMes(dados, '2026-12')).toEqual([])
    expect(recebimentosDoMes(dados, '2027-01')).toEqual([{ recebimento, vencimento: '2027-01-31' }])
    expect(recebimentosDoMes(dados, '2027-02')).toEqual([
      { recebimento, vencimento: '2027-02-28', entrada },
    ])
  })

  it('ignora entrada apagada', () => {
    const dados = dadosVazios({
      recebimentos: [umRecebimento()],
      entradas: [
        {
          id: 'ent-1',
          criadoEm: '2026-12-05',
          criadoPor: 'lucas@x.com',
          apagadoEm: '2026-12-06',
          descricao: 'Cliente X',
          valor: 150000,
          data: '2026-12-05',
          dono: 'lucas@x.com',
          categoriaId: 'cat-salario',
          recebimentoId: 'rec-1',
          mesRecebimento: '2026-12',
        },
      ],
    })

    expect(recebimentosDoMes(dados, '2026-12')[0].entrada).toBeUndefined()
  })

  it('recebimento pausado não aparece depois da pausa', () => {
    const dados = dadosVazios({ recebimentos: [umRecebimento({ pausadoDesde: '2027-02' })] })

    expect(recebimentosDoMes(dados, '2027-01')).toHaveLength(1)
    expect(recebimentosDoMes(dados, '2027-02')).toEqual([])
    expect(recebimentosDoMes(dados, '2027-05')).toEqual([])
  })

  it('recebimento encerrado ou apagado não aparece', () => {
    const dados = dadosVazios({
      recebimentos: [
        umRecebimento({ id: 'a', encerradoDesde: '2027-01' }),
        umRecebimento({ id: 'b', apagadoEm: '2026-12-02' }),
      ],
    })

    expect(recebimentosDoMes(dados, '2026-12').map((r) => r.recebimento.id)).toEqual(['a'])
    expect(recebimentosDoMes(dados, '2027-01')).toEqual([])
  })
})

describe('dia da série', () => {
  it('DAS com dasDia 31 desde fevereiro cai em 28/02, 31/03 e 30/04', () => {
    const empresa = umaEmpresa({ dasDesde: '2027-02', dasDia: 31 })
    const dados = dadosVazios({ empresas: [empresa] })

    expect(
      parcelasDaConta(contaDoDas(empresa, []), dados, '2027-04').map((p) => p.vencimento),
    ).toEqual(['2027-02-28', '2027-03-31', '2027-04-30'])
  })

  it('sem cartão usa conta.dia quando data foi ajustada ao fim do mês', () => {
    const conta = umaConta({ tipo: 'parcelada', parcelas: 2, data: '2027-04-30', dia: 31 })

    expect(
      parcelasDaConta(conta, dadosVazios({ contas: [conta] }), '2030-01').map((p) => p.vencimento),
    ).toEqual(['2027-04-30', '2027-05-31'])
  })
})

describe('valor do DAS por mês', () => {
  it('usa a última mudança do histórico com desdeMes até o mês, senão dasValor', () => {
    const dados = dadosVazios({
      empresas: [
        umaEmpresa({
          dasDesde: '2027-01',
          dasValor: 7000,
          historicoDas: [
            { desdeMes: '2027-05', valor: 9000 },
            { desdeMes: '2027-03', valor: 8000 },
          ],
        }),
      ],
    })
    const valores = ['2027-02', '2027-03', '2027-04', '2027-05', '2027-09'].map(
      (mes) => ocorrenciasDoMes(dados, mes)[0].valor,
    )

    expect(valores).toEqual([7000, 8000, 8000, 9000, 9000])
  })
})

describe('pausas de recebimento', () => {
  it('pausa de 2027-02 retomada em 2027-05 tira fevereiro, março e abril', () => {
    const dados = dadosVazios({
      recebimentos: [umRecebimento({ pausas: [{ desde: '2027-02', ate: '2027-05' }] })],
    })
    const presentes = ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05'].map(
      (mes) => recebimentosDoMes(dados, mes).length,
    )

    expect(presentes).toEqual([1, 0, 0, 0, 1])
  })

  it('pausa sem fim tira todos os meses a partir dela', () => {
    const dados = dadosVazios({ recebimentos: [umRecebimento({ pausas: [{ desde: '2027-02' }] })] })

    expect(recebimentosDoMes(dados, '2027-08')).toEqual([])
  })
})

describe('pausarRecebimento / retomarRecebimento', () => {
  it('pausar a partir de um mês tira o recebimento dali em diante', () => {
    const pausado = pausarRecebimento(umRecebimento(), '2027-02')
    expect(pausado.pausas).toEqual([{ desde: '2027-02' }])
    expect(pausadoNoMes(pausado, '2027-01')).toBe(false)
    expect(pausadoNoMes(pausado, '2027-05')).toBe(true)
    expect(pausarRecebimento(pausado, '2027-03')).toBe(pausado)
  })

  it('retomar termina a pausa no mês; pausa que começava nele some', () => {
    const r = umRecebimento({ pausas: [{ desde: '2027-02' }] })
    expect(retomarRecebimento(r, '2027-04').pausas).toEqual([{ desde: '2027-02', ate: '2027-04' }])
    expect('pausas' in retomarRecebimento(r, '2027-02')).toBe(false)
    expect(retomarRecebimento(r, '2027-01')).toBe(r)
  })

  it('retomar converte o pausadoDesde legado', () => {
    const retomado = retomarRecebimento(umRecebimento({ pausadoDesde: '2027-01' }), '2027-03')
    expect('pausadoDesde' in retomado).toBe(false)
    expect(retomado.pausas).toEqual([{ desde: '2027-01', ate: '2027-03' }])
    expect(pausadoNoMes(retomado, '2027-03')).toBe(false)
  })
})
