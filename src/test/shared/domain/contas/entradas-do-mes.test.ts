import { describe, expect, it } from 'vitest'
import { entradasDoMes } from '@/shared/domain/contas/entradas-do-mes'
import {
  dadosVazios,
  umaEntrada,
  umaPessoa,
  umMovimentoDivida,
  umRecebimento,
} from '@/test/shared/domain/contas/dados-de-teste'

const HOJE = '2026-12-11'

// Mãe deve R$ 900 em 3x a partir de 10/12 (emprestado pelo Lucas).
const emprestimo = umMovimentoDivida({
  id: 'emp-mae',
  valor: 90000,
  parcelas: 3,
  primeiroVencimento: '2026-12-10',
})

describe('entradasDoMes', () => {
  it('sem nada lançado tudo vem vazio e zerado', () => {
    expect(entradasDoMes(dadosVazios(), '2026-12', HOJE)).toEqual({
      aReceber: [],
      recebido: [],
      pausados: [],
      naoVem: [],
      faltaReceber: 0,
      jaRecebido: 0,
    })
  })

  it('recebimento fixo sem marcar fica a receber; passou do dia, atrasado', () => {
    const dados = dadosVazios({
      recebimentos: [
        umRecebimento({ id: 'r5', dia: 5 }),
        umRecebimento({ id: 'r20', dia: 20, valor: 50000 }),
      ],
    })
    const { aReceber, faltaReceber } = entradasDoMes(dados, '2026-12', HOJE)
    expect(aReceber.map((i) => [i.chave, i.data, i.tipo === 'recebimento' && i.atrasado])).toEqual([
      ['recebimento:r5', '2026-12-05', true],
      ['recebimento:r20', '2026-12-20', false],
    ])
    expect(faltaReceber).toBe(200000)
  })

  it('recebimento marcado sai do a receber e entra no recebido (mesmo recebido noutro mês)', () => {
    const dados = dadosVazios({
      recebimentos: [umRecebimento()],
      entradas: [
        umaEntrada({
          id: 'e1',
          data: '2027-01-03',
          valor: 155000,
          recebimentoId: 'rec-1',
          mesRecebimento: '2026-12',
        }),
        umaEntrada({ id: 'e2', data: '2026-12-08', valor: 39000, empresaId: 'emp-1' }),
        umaEntrada({ id: 'e3', data: '2026-11-30' }),
      ],
    })
    const dez = entradasDoMes(dados, '2026-12', HOJE)
    expect(dez.aReceber).toEqual([])
    expect(dez.recebido.map((i) => i.chave)).toEqual(['entrada:e2', 'entrada:e1'])
    expect(dez.recebido[0]).toMatchObject({ tipo: 'entrada', comNota: true })
    expect(dez.recebido.map((i) => i.tipo === 'entrada' && i.noMes)).toEqual([true, false])
    // Já recebido = o caixa do mês: a de janeiro não conta em dezembro.
    expect(dez.jaRecebido).toBe(39000)
    expect(entradasDoMes(dados, '2027-01', HOJE).jaRecebido).toBe(155000)
  })

  it('a parte do mês que a pessoa de fora deve aparece a receber; a devolução, no recebido', () => {
    const devolvido = umMovimentoDivida({
      id: 'dev',
      tipo: 'abatimento',
      valor: 10000,
      data: '2026-12-09',
      descricao: 'Devolução',
      alocacao: { semData: 0, comData: [{ contaId: 'emp-mae', indice: 1, valor: 10000 }] },
    })
    const dados = dadosVazios({
      pessoas: [umaPessoa({ nome: 'Mãe' })],
      movimentosDivida: [emprestimo, devolvido],
    })
    const { aReceber, recebido, faltaReceber, jaRecebido } = entradasDoMes(dados, '2026-12', HOJE)
    expect(aReceber).toHaveLength(1)
    expect(aReceber[0]).toMatchObject({
      tipo: 'devolucao',
      pessoaId: 'pessoa-1',
      data: '2026-12-10',
      valor: 20000,
      atrasado: true,
    })
    expect(recebido).toMatchObject([{ tipo: 'devolucao', chave: 'devolvido:dev', valor: 10000 }])
    expect(faltaReceber).toBe(20000)
    // Devolução entra no saldo, mas não nos relatórios de entradas.
    expect(jaRecebido).toBe(0)
  })

  it('acerto entre o casal não entra em Entradas', () => {
    const dados = dadosVazios({
      movimentosDivida: [
        umMovimentoDivida({ pessoaId: 'yasmin@x.com', parcelas: 2, primeiroVencimento: HOJE }),
        umMovimentoDivida({ id: 'a', pessoaId: 'yasmin@x.com', tipo: 'abatimento', data: HOJE }),
      ],
    })
    const doMes = entradasDoMes(dados, '2026-12', HOJE)
    expect(doMes.aReceber).toEqual([])
    expect(doMes.recebido).toEqual([])
  })

  it('recebimento pausado no mês vai para os pausados, fora do a receber', () => {
    const pausado = umRecebimento({ pausas: [{ desde: '2026-12' }] })
    const doMes = entradasDoMes(dadosVazios({ recebimentos: [pausado] }), '2026-12', HOJE)
    expect(doMes.aReceber).toEqual([])
    expect(doMes.pausados).toEqual([pausado])
  })

  it('o atrasado de meses anteriores entra só no mês de hoje', () => {
    // R$ 100 de novembro em atraso (hoje é 11/12); parcelas de R$ 100 até fevereiro.
    const dados = dadosVazios({
      config: { saldoInicial: 0, dataInicio: '2026-11-01' },
      pessoas: [umaPessoa({ nome: 'Mãe' })],
      movimentosDivida: [
        { ...emprestimo, valor: 40000, parcelas: 4, primeiroVencimento: '2026-11-20' },
      ],
    })
    const [dez] = entradasDoMes(dados, '2026-12', HOJE).aReceber
    expect(dez).toMatchObject({ valor: 20000, atrasadoAnterior: 10000, atrasado: true })
    expect(dez.tipo === 'devolucao' && dez.contas[0].valor).toBe(20000)
    expect(entradasDoMes(dados, '2026-12', HOJE).faltaReceber).toBe(20000)
    for (const mes of ['2027-01', '2027-02']) {
      const doMes = entradasDoMes(dados, mes, HOJE)
      expect(doMes.aReceber[0]).toMatchObject({ valor: 10000, atrasadoAnterior: 0 })
      expect(doMes.faltaReceber).toBe(10000)
    }
    // Mês passado: só a parte dele.
    const [nov] = entradasDoMes(dados, '2026-11', HOJE).aReceber
    expect(nov).toMatchObject({ valor: 10000, atrasadoAnterior: 0 })
  })

  it('recebimento que "não vem este mês" sai do a receber e vai para naoVem; pausa de verdade fica em pausados', () => {
    const naoVem = umRecebimento({
      id: 'rec-nv',
      descricao: 'Studio Lume',
      valoresPorMes: [{ mes: '2026-12', valor: 0 }],
    })
    const pausado = umRecebimento({ id: 'rec-p', pausas: [{ desde: '2026-12', ate: '2027-01' }] })
    const r = entradasDoMes(dadosVazios({ recebimentos: [naoVem, pausado] }), '2026-12', HOJE)
    expect(r.aReceber).toEqual([])
    expect(r.naoVem.map((x) => x.id)).toEqual(['rec-nv'])
    expect(r.pausados.map((x) => x.id)).toEqual(['rec-p'])
    expect(r.faltaReceber).toBe(0)

    // Nos outros meses ele vem normalmente.
    const jan = entradasDoMes(dadosVazios({ recebimentos: [naoVem] }), '2027-01', HOJE)
    expect(jan.naoVem).toEqual([])
    expect(jan.aReceber.map((x) => x.chave)).toEqual(['recebimento:rec-nv'])
  })
})
