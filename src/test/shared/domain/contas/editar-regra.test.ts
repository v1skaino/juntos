import { describe, expect, it } from 'vitest'
import { editarRegra } from '@/shared/domain/contas/editar-regra'
import { faturaDaCompra } from '@/shared/domain/contas/fatura-calendario'
import { parcelasDaConta } from '@/shared/domain/contas/ocorrencias'
import type { Conta, ExcecaoParcela, Pagamento } from '@/shared/domain/contas/types'
import {
  dadosVazios,
  umaConta,
  umaEmpresa,
  umCartao,
} from '@/test/shared/domain/contas/dados-de-teste'

function agora() {
  let n = 0
  return {
    id: () => `novo-${++n}`,
    hoje: '2026-12-12',
    quem: 'yasmin@x.com',
  }
}

const pagamento: Pagamento = {
  id: 'pag-1',
  criadoEm: '2027-01-10',
  criadoPor: 'lucas@x.com',
  alvo: { tipo: 'parcela', contaId: 'conta-1', indice: 1 },
  valor: 10000,
  data: '2027-01-10',
  quem: 'lucas@x.com',
}

const parcelada = umaConta({
  tipo: 'parcelada',
  valorTotal: 100000,
  parcelas: 10,
  data: '2027-01-10',
})

describe('editarRegra', () => {
  it('editar este mês cria exceção', () => {
    const dados = dadosVazios({ contas: [parcelada] })

    const plano = editarRegra(dados, 'conta-1', 3, { valorTotal: 15000 }, 'este', agora())

    expect(plano).toEqual({
      inserir: {
        excecoes: [
          {
            id: 'novo-1',
            criadoEm: '2026-12-12',
            criadoPor: 'yasmin@x.com',
            contaId: 'conta-1',
            indice: 3,
            valor: 15000,
          },
        ],
      },
      atualizar: [],
    })
  })

  it('editar este mês com data sem cartão muda o vencimento', () => {
    const dados = dadosVazios({ contas: [parcelada] })

    const plano = editarRegra(dados, 'conta-1', 2, { data: '2027-03-05' }, 'este', agora())

    expect(plano.inserir.excecoes?.[0]).toMatchObject({ indice: 2, vencimento: '2027-03-05' })
  })

  it('editar este mês com data no cartão muda a fatura', () => {
    const conta = umaConta({ cartaoId: 'cartao-1', tipo: 'parcelada', parcelas: 3 })
    const dados = dadosVazios({ cartoes: [umCartao()], contas: [conta] })

    const plano = editarRegra(dados, 'conta-1', 1, { data: '2027-02-01' }, 'este', agora())

    expect(plano.inserir.excecoes?.[0]).toMatchObject({ indice: 1, mesFatura: '2027-02' })
  })

  it('apagar só esta marca a exceção como removida', () => {
    const dados = dadosVazios({ contas: [parcelada] })

    const plano = editarRegra(dados, 'conta-1', 2, { apagadoEm: '2026-12-12' }, 'este', agora())

    expect(plano.inserir.excecoes?.[0]).toMatchObject({ indice: 2, removida: true })
  })

  it('editar este mês de novo atualiza a exceção que já existe', () => {
    const existente: ExcecaoParcela = {
      id: 'exc-1',
      criadoEm: '2026-12-05',
      criadoPor: 'lucas@x.com',
      contaId: 'conta-1',
      indice: 3,
      valor: 12000,
    }
    const dados = dadosVazios({ contas: [parcelada], excecoes: [existente] })

    const plano = editarRegra(dados, 'conta-1', 3, { valorTotal: 15000 }, 'este', agora())

    expect(plano).toEqual({
      inserir: {},
      atualizar: [{ aba: 'excecoes', id: 'exc-1', campos: { valor: 15000 } }],
    })
  })

  it('editar este e os próximos encerra a regra no mês anterior e cria regra nova', () => {
    const dados = dadosVazios({ contas: [parcelada], pagamentos: [pagamento] })

    const plano = editarRegra(
      dados,
      'conta-1',
      4,
      { descricao: 'Geladeira nova' },
      'proximos',
      agora(),
    )

    expect(plano.atualizar).toEqual([
      { aba: 'contas', id: 'conta-1', campos: { ateMes: '2027-03' } },
    ])
    const nova = plano.inserir.contas?.[0] as Conta
    expect(nova).toMatchObject({
      id: 'novo-1',
      criadoEm: '2026-12-12',
      criadoPor: 'yasmin@x.com',
      origemId: 'conta-1',
      descricao: 'Geladeira nova',
      tipo: 'parcelada',
      parcelas: 7,
      valoresParcelas: [10000, 10000, 10000, 10000, 10000, 10000, 10000],
      valorTotal: 70000,
      jaPagas: 0,
      data: '2027-04-10',
    })
    expect(plano.inserir.pagamentos).toBeUndefined()

    // A série continua igual: 3 na regra antiga + 7 na nova, mesmas datas.
    const encerrada = { ...parcelada, ateMes: '2027-03' }
    const depois = dadosVazios({ contas: [encerrada, nova] })
    const vencimentos = [
      ...parcelasDaConta(encerrada, depois, '2030-01'),
      ...parcelasDaConta(nova, depois, '2030-01'),
    ].map((p) => p.vencimento)
    expect(vencimentos).toEqual(
      parcelasDaConta(parcelada, dadosVazios(), '2030-01').map((p) => p.vencimento),
    )
  })

  it('este e os próximos com novo valor total divide o valor da série original', () => {
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 30000,
      parcelas: 3,
      data: '2027-01-10',
    })
    const dados = dadosVazios({ contas: [conta] })

    const plano = editarRegra(dados, 'conta-1', 2, { valorTotal: 30001 }, 'proximos', agora())

    expect(plano.inserir.contas?.[0]).toMatchObject({
      parcelas: 2,
      valoresParcelas: [10000, 10000],
      valorTotal: 20000,
    })
  })

  it('este e os próximos de assinatura copia o valor novo e começa no mês da parcela', () => {
    const conta = umaConta({ tipo: 'assinatura', valorTotal: 3990, data: '2027-01-15' })
    const dados = dadosVazios({ contas: [conta] })

    const plano = editarRegra(dados, 'conta-1', 3, { valorTotal: 4590 }, 'proximos', agora())

    expect(plano.atualizar).toEqual([
      { aba: 'contas', id: 'conta-1', campos: { ateMes: '2027-02' } },
    ])
    expect(plano.inserir.contas?.[0]).toMatchObject({
      tipo: 'assinatura',
      valorTotal: 4590,
      data: '2027-03-15',
      origemId: 'conta-1',
    })
  })

  it('este e os próximos no cartão mantém as faturas', () => {
    const cartao = umCartao()
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 30000,
      parcelas: 3,
      data: '2026-12-11',
      cartaoId: 'cartao-1',
    })
    const dados = dadosVazios({ cartoes: [cartao], contas: [conta] })

    const plano = editarRegra(dados, 'conta-1', 2, { descricao: 'x' }, 'proximos', agora())
    const nova = plano.inserir.contas?.[0] as Conta

    expect(plano.atualizar[0].campos).toEqual({ ateMes: '2027-01' })
    expect(faturaDaCompra(nova.data, cartao).mes).toBe('2027-02')
    expect(parcelasDaConta(nova, dados, '2030-01').map((p) => p.mesFatura)).toEqual([
      '2027-02',
      '2027-03',
    ])
  })

  it('apagar este e os próximos só encerra a regra', () => {
    const dados = dadosVazios({ contas: [parcelada] })

    const plano = editarRegra(dados, 'conta-1', 4, { apagadoEm: '2026-12-12' }, 'proximos', agora())

    expect(plano).toEqual({
      inserir: {},
      atualizar: [{ aba: 'contas', id: 'conta-1', campos: { ateMes: '2027-03' } }],
    })
  })

  it('editar todos muda o nome em todas e mantém pagamentos', () => {
    const dados = dadosVazios({ contas: [parcelada], pagamentos: [pagamento] })

    const plano = editarRegra(
      dados,
      'conta-1',
      4,
      { descricao: 'Geladeira nova', id: 'outro', criadoPor: 'x' },
      'todos',
      agora(),
    )

    expect(plano).toEqual({
      inserir: {},
      atualizar: [{ aba: 'contas', id: 'conta-1', campos: { descricao: 'Geladeira nova' } }],
    })
  })

  it('este e os próximos leva as parcelas já pagas antes do app que ficam na regra nova', () => {
    const conta = { ...parcelada, jaPagas: 5 }
    const plano = editarRegra(
      dadosVazios({ contas: [conta] }),
      'conta-1',
      4,
      {},
      'proximos',
      agora(),
    )

    expect(plano.inserir.contas?.[0].jaPagas).toBe(2)
  })

  it('DAS aceita editar só um mês e recusa os outros escopos', () => {
    const dados = dadosVazios({ empresas: [umaEmpresa()] })

    expect(
      editarRegra(dados, 'das:emp-1', 2, { valorTotal: 9000 }, 'este', agora()).inserir.excecoes,
    ).toMatchObject([{ contaId: 'das:emp-1', indice: 2, valor: 9000 }])
    expect(() => editarRegra(dados, 'das:emp-1', 2, {}, 'todos', agora())).toThrow()
    expect(() => editarRegra(dados, 'das:emp-1', 2, {}, 'proximos', agora())).toThrow()
  })

  it('conta inexistente dá erro', () => {
    expect(() => editarRegra(dadosVazios(), 'nada', 1, {}, 'todos', agora())).toThrow()
  })
})
