import { describe, expect, it } from 'vitest'
import { contaDaDevolucao, devolucao, salvarMovimentoDivida } from '@/shared/domain/contas/comandos'
import { umaPessoa, umMovimentoDivida } from '@/test/shared/domain/contas/dados-de-teste'
import { agora, dadosIniciais, EMAIL, HOJE } from './base'

const comUmaDivida = () =>
  dadosIniciais({ pessoas: [umaPessoa()], movimentosDivida: [umMovimentoDivida()] })

const comDuasDividas = () =>
  dadosIniciais({
    pessoas: [umaPessoa()],
    movimentosDivida: [
      umMovimentoDivida({ id: 'm1', credor: 'lucas@x.com' }),
      umMovimentoDivida({ id: 'm2', credor: EMAIL }),
    ],
  })

describe('salvarMovimentoDivida', () => {
  it('valor zero é recusado', () => {
    expect(() =>
      salvarMovimentoDivida(
        dadosIniciais(),
        { ...umMovimentoDivida(), id: undefined, valor: 0 },
        agora(),
      ),
    ).toThrow('O valor precisa ser maior que zero.')
  })

  it('empréstimo parcelado sem primeiro vencimento é recusado', () => {
    expect(() =>
      salvarMovimentoDivida(
        dadosIniciais(),
        { ...umMovimentoDivida(), id: undefined, parcelas: 3 },
        agora(),
      ),
    ).toThrow('Informe o primeiro vencimento.')
  })

  it('movimento novo é inserido', () => {
    const resultado = salvarMovimentoDivida(
      dadosIniciais(),
      { ...umMovimentoDivida(), id: undefined },
      agora(),
    )
    expect(resultado.plano.inserir.movimentosDivida).toEqual([
      expect.objectContaining({ id: 'novo-1', valor: 10000, criadoPor: EMAIL }),
    ])
  })
})

describe('contaDaDevolucao', () => {
  it('sem nada em aberto com a pessoa é recusado', () => {
    expect(() => contaDaDevolucao(dadosIniciais(), 'pessoa-1', '2026-12', HOJE)).toThrow(
      'Não há nada em aberto com essa pessoa.',
    )
  })

  it('com mais de uma dívida, pede a escolha; `qual` desempata', () => {
    expect(() => contaDaDevolucao(comDuasDividas(), 'pessoa-1', '2026-12', HOJE)).toThrow(
      'Escolha a qual dívida essa devolução se refere.',
    )
    const conta = contaDaDevolucao(comDuasDividas(), 'pessoa-1', '2026-12', HOJE, {
      credor: EMAIL,
    })
    expect(conta.credor).toBe(EMAIL)
  })

  it('`qual` que não bate com nenhuma conta é recusado', () => {
    expect(() =>
      contaDaDevolucao(comUmaDivida(), 'pessoa-1', '2026-12', HOJE, { sentido: 'devemos' }),
    ).toThrow('Não há nada em aberto com essa pessoa.')
  })
})

describe('devolucao', () => {
  it('valor zero ou negativo é recusado', () => {
    for (const valor of [0, -100]) {
      expect(() =>
        devolucao(comUmaDivida(), 'pessoa-1', valor, HOJE, undefined, undefined, agora()),
      ).toThrow('O valor precisa ser maior que zero.')
    }
  })

  it('devolução ambígua pede a escolha da dívida', () => {
    expect(() =>
      devolucao(comDuasDividas(), 'pessoa-1', 1000, HOJE, undefined, undefined, agora()),
    ).toThrow('Escolha a qual dívida essa devolução se refere.')
  })

  it('insere o abatimento na conta da pessoa, com a alocação', () => {
    const { plano } = devolucao(
      comUmaDivida(),
      'pessoa-1',
      1000,
      HOJE,
      undefined,
      undefined,
      agora(),
    )
    expect(plano).toEqual({
      inserir: {
        movimentosDivida: [
          {
            id: 'novo-1',
            criadoEm: HOJE,
            criadoPor: EMAIL,
            pessoaId: 'pessoa-1',
            sentido: 'devem',
            tipo: 'abatimento',
            valor: 1000,
            data: HOJE,
            descricao: 'Devolução',
            credor: 'lucas@x.com',
            alocacao: { semData: 1000, comData: [] },
          },
        ],
      },
      atualizar: [],
    })
  })

  it('com `qual`, abate a dívida escolhida', () => {
    const { plano } = devolucao(
      comDuasDividas(),
      'pessoa-1',
      1000,
      HOJE,
      undefined,
      { credor: EMAIL },
      agora(),
    )
    expect(plano.inserir.movimentosDivida).toEqual([expect.objectContaining({ credor: EMAIL })])
  })

  it('valor maior que o que falta é recusado', () => {
    expect(() =>
      devolucao(comUmaDivida(), 'pessoa-1', 10001, HOJE, undefined, undefined, agora()),
    ).toThrow('O valor é maior que o que falta')
  })
})
