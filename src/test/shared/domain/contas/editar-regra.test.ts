import { describe, expect, it } from 'vitest'
import {
  aplicarPlano,
  editarRegra,
  garantirFaturasPagasIntactas,
  type EscopoEdicao,
} from '@/shared/domain/contas/editar-regra'
import { dataDeCompraDaFatura, faturaDaCompra } from '@/shared/domain/contas/fatura-calendario'
import { parcelasDaConta } from '@/shared/domain/contas/ocorrencias'
import type { Conta, DadosContas, ExcecaoParcela, Pagamento } from '@/shared/domain/contas/types'
import {
  dadosVazios,
  umaConta,
  umaEmpresa,
  umCartao,
  umPagamentoDeFatura,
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

    // O nome novo vale também para as parcelas de antes (regra encerrada).
    expect(plano.atualizar).toEqual([
      { aba: 'contas', id: 'conta-1', campos: { ateMes: '2027-03', descricao: 'Geladeira nova' } },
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

    expect(plano.atualizar[0].campos).toEqual({ ateMes: '2027-01', descricao: 'x' })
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

  it('conta inexistente dá erro', () => {
    expect(() => editarRegra(dadosVazios(), 'nada', 1, {}, 'todos', agora())).toThrow()
  })
})

describe('editarRegra: séries sem perder nada', () => {
  it('todos com novo valor depois de dividir a série redivide sem valoresParcelas', () => {
    const dados = dadosVazios({ contas: [parcelada] })
    const nova = editarRegra(dados, 'conta-1', 4, {}, 'proximos', agora()).inserir
      .contas?.[0] as Conta
    const depois = dadosVazios({ contas: [{ ...parcelada, ateMes: '2027-03' }, nova] })

    const plano = editarRegra(depois, nova.id, 1, { valorTotal: 140000 }, 'todos', agora())
    const campos = plano.atualizar[0].campos as Partial<Conta>
    expect(campos).toEqual({ valorTotal: 140000, valoresParcelas: undefined })

    const editada = { ...nova, ...campos }
    expect(parcelasDaConta(editada, depois, '2030-01').map((p) => p.valor)).toEqual(
      Array(7).fill(20000),
    )
  })

  it('este e os próximos leva as exceções das parcelas seguintes para a regra nova', () => {
    const excecoes: ExcecaoParcela[] = [
      { id: 'e1', criadoEm: '2026-12-01', criadoPor: 'l', contaId: 'conta-1', indice: 2, valor: 1 },
      { id: 'e2', criadoEm: '2026-12-01', criadoPor: 'l', contaId: 'conta-1', indice: 5, valor: 5 },
      {
        id: 'e3',
        criadoEm: '2026-12-02',
        criadoPor: 'l',
        contaId: 'conta-1',
        indice: 5,
        removida: true,
      },
      {
        id: 'e4',
        criadoEm: '2026-12-02',
        criadoPor: 'l',
        apagadoEm: '2026-12-03',
        contaId: 'conta-1',
        indice: 6,
        valor: 6,
      },
    ]
    const dados = dadosVazios({ contas: [parcelada], excecoes })

    const plano = editarRegra(dados, 'conta-1', 4, {}, 'proximos', agora())

    expect(plano.inserir.excecoes).toEqual([
      {
        id: 'novo-2',
        criadoEm: '2026-12-12',
        criadoPor: 'yasmin@x.com',
        contaId: 'novo-1',
        indice: 2,
        valor: 5,
        removida: true,
      },
    ])
  })

  it('este e os próximos aponta os pagamentos das parcelas seguintes para a regra nova', () => {
    const pagamentos: Pagamento[] = [1, 4, 6].map((indice) => ({
      ...pagamento,
      id: `pag-${indice}`,
      alvo: { tipo: 'parcela' as const, contaId: 'conta-1', indice },
    }))
    const dados = dadosVazios({ contas: [parcelada], pagamentos })

    const plano = editarRegra(dados, 'conta-1', 4, {}, 'proximos', agora())

    expect(plano.atualizar.slice(1)).toEqual([
      {
        aba: 'pagamentos',
        id: 'pag-4',
        campos: { alvo: { tipo: 'parcela', contaId: 'novo-1', indice: 1 } },
      },
      {
        aba: 'pagamentos',
        id: 'pag-6',
        campos: { alvo: { tipo: 'parcela', contaId: 'novo-1', indice: 3 } },
      },
    ])
  })

  it('este e os próximos de série no dia 31 dividida em abril mantém o 31 em maio', () => {
    const conta = umaConta({
      tipo: 'parcelada',
      valorTotal: 60000,
      parcelas: 6,
      data: '2027-01-31',
    })
    const dados = dadosVazios({ contas: [conta] })

    const nova = editarRegra(dados, 'conta-1', 4, { descricao: 'x' }, 'proximos', agora()).inserir
      .contas?.[0] as Conta

    expect([nova.data, nova.dia]).toEqual(['2027-04-30', 31])
    expect(parcelasDaConta(nova, dados, '2030-01').map((p) => p.vencimento)).toEqual([
      '2027-04-30',
      '2027-05-31',
      '2027-06-30',
    ])
  })

  it('este atualiza a exceção mais recente da parcela', () => {
    const excecoes: ExcecaoParcela[] = [
      { id: 'velha', criadoEm: '2026-12-01', criadoPor: 'l', contaId: 'conta-1', indice: 2 },
      { id: 'nova', criadoEm: '2026-12-09', criadoPor: 'l', contaId: 'conta-1', indice: 2 },
      { id: 'meio', criadoEm: '2026-12-05', criadoPor: 'l', contaId: 'conta-1', indice: 2 },
    ]
    const dados = dadosVazios({ contas: [parcelada], excecoes })

    const plano = editarRegra(dados, 'conta-1', 2, { valorTotal: 1 }, 'este', agora())

    expect(plano.atualizar).toEqual([{ aba: 'excecoes', id: 'nova', campos: { valor: 1 } }])
  })

  it('todos muda descrição e categoria em toda a série, e o valor só na regra editada', () => {
    const a = umaConta({ id: 'a' })
    const b = umaConta({ id: 'b', origemId: 'a' })
    const c = umaConta({ id: 'c', origemId: 'b' })
    const outra = umaConta({ id: 'outra' })
    const dados = dadosVazios({ contas: [a, b, c, outra] })

    const plano = editarRegra(
      dados,
      'b',
      1,
      { descricao: 'Nova', categoriaId: 'cat-x', valorTotal: 5 },
      'todos',
      agora(),
    )

    expect(plano.atualizar).toEqual([
      {
        aba: 'contas',
        id: 'b',
        campos: { descricao: 'Nova', categoriaId: 'cat-x', valorTotal: 5 },
      },
      { aba: 'contas', id: 'a', campos: { descricao: 'Nova', categoriaId: 'cat-x' } },
      { aba: 'contas', id: 'c', campos: { descricao: 'Nova', categoriaId: 'cat-x' } },
    ])
  })
})

describe('editarRegra: DAS', () => {
  const dados = dadosVazios({
    empresas: [
      umaEmpresa({ dasDesde: '2027-01', historicoDas: [{ desdeMes: '2027-06', valor: 8000 }] }),
    ],
  })

  it('só esta cria exceção', () => {
    expect(
      editarRegra(dados, 'das:emp-1', 2, { valorTotal: 9000 }, 'este', agora()).inserir.excecoes,
    ).toMatchObject([{ contaId: 'das:emp-1', indice: 2, valor: 9000 }])
  })

  it('esta e as próximas acrescenta ao histórico a partir do mês da parcela', () => {
    expect(editarRegra(dados, 'das:emp-1', 3, { valorTotal: 9000 }, 'proximos', agora())).toEqual({
      inserir: {},
      atualizar: [
        {
          aba: 'empresas',
          id: 'emp-1',
          campos: { historicoDas: [{ desdeMes: '2027-03', valor: 9000 }] },
        },
      ],
    })
  })

  it('esta e as próximas sem valor dá erro', () => {
    expect(() => editarRegra(dados, 'das:emp-1', 3, {}, 'proximos', agora())).toThrow()
  })

  it('todas troca o dasValor e limpa o histórico', () => {
    expect(editarRegra(dados, 'das:emp-1', 3, { valorTotal: 9000 }, 'todos', agora())).toEqual({
      inserir: {},
      atualizar: [
        {
          aba: 'empresas',
          id: 'emp-1',
          campos: { dasValor: 9000, historicoDas: undefined },
        },
      ],
    })
  })
})

// Monta o plano de `editarRegra`, aplica em memória e confere as faturas
// pagas (o que o provider faz antes de gravar uma edição).
function editarEConferir(
  dados: DadosContas,
  contaId: string,
  indice: number,
  mudancas: Partial<Conta>,
  escopo: EscopoEdicao,
  hoje: string,
): void {
  const plano = editarRegra(dados, contaId, indice, mudancas, escopo, { ...agora(), hoje })
  garantirFaturasPagasIntactas(dados, aplicarPlano(dados, plano), hoje)
}

describe('garantirFaturasPagasIntactas', () => {
  const MENSAGEM = 'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.'
  // Compra em 11/12 (depois do fechamento, dia 3), 3x: faturas 2027-01, 02 e 03.
  const compra = umaConta({
    tipo: 'parcelada',
    valorTotal: 30000,
    parcelas: 3,
    data: '2026-12-11',
    cartaoId: 'cartao-1',
  })
  const dados = dadosVazios({
    cartoes: [umCartao()],
    contas: [compra],
    pagamentos: [
      umPagamentoDeFatura({
        alvo: { tipo: 'fatura', cartaoId: 'cartao-1', mes: '2027-01' },
        valor: 10000,
        data: '2027-01-08',
      }),
    ],
  })
  const hoje = '2027-01-12'

  it('só esta: recusa a parcela da fatura paga e libera as outras', () => {
    expect(() => editarEConferir(dados, 'conta-1', 1, { valorTotal: 5000 }, 'este', hoje)).toThrow(
      MENSAGEM,
    )
    expect(() =>
      editarEConferir(dados, 'conta-1', 2, { valorTotal: 5000 }, 'este', hoje),
    ).not.toThrow()
  })

  it('esta e as próximas: recusa a partir da parcela paga, libera depois dela', () => {
    expect(() =>
      editarEConferir(dados, 'conta-1', 1, { apagadoEm: hoje }, 'proximos', hoje),
    ).toThrow(MENSAGEM)
    expect(() =>
      editarEConferir(dados, 'conta-1', 2, { apagadoEm: hoje }, 'proximos', hoje),
    ).not.toThrow()
  })

  it('todas: apagar ou mudar valor recusa; mudar só a descrição libera', () => {
    expect(() => editarEConferir(dados, 'conta-1', 1, { apagadoEm: hoje }, 'todos', hoje)).toThrow(
      MENSAGEM,
    )
    expect(() => editarEConferir(dados, 'conta-1', 1, { valorTotal: 1 }, 'todos', hoje)).toThrow(
      MENSAGEM,
    )
    expect(() =>
      editarEConferir(dados, 'conta-1', 1, { descricao: 'Sofá' }, 'todos', hoje),
    ).not.toThrow()
  })

  it('todas: apagar recusa quando outra regra da série tem fatura paga', () => {
    const continuacao = umaConta({ id: 'conta-2', origemId: 'conta-1', data: '2027-03-01' })
    const comSerie = dadosVazios({ ...dados, contas: [compra, continuacao] })
    expect(() =>
      editarEConferir(comSerie, 'conta-2', 1, { apagadoEm: hoje }, 'todos', hoje),
    ).toThrow(MENSAGEM)
  })

  it('mover compra para dentro de fatura paga é recusado', () => {
    // 05/01 é depois do fechamento (dia 3): fatura 2027-02, ainda não paga.
    const outra = umaConta({ id: 'outra', data: '2027-01-05', cartaoId: 'cartao-1' })
    const comOutra = dadosVazios({ ...dados, contas: [compra, outra] })
    expect(() =>
      editarEConferir(comOutra, 'outra', 1, { data: '2026-12-20' }, 'todos', hoje),
    ).toThrow(MENSAGEM)
    expect(() =>
      editarEConferir(comOutra, 'outra', 1, { data: '2027-01-20' }, 'todos', hoje),
    ).not.toThrow()
  })

  it('nova compra numa fatura paga é recusada', () => {
    const nova = umaConta({ id: 'nova', data: '2026-12-20', cartaoId: 'cartao-1' })
    const depois = aplicarPlano(dados, { inserir: { contas: [nova] }, atualizar: [] })
    expect(() => garantirFaturasPagasIntactas(dados, depois, hoje)).toThrow(MENSAGEM)

    const fora = umaConta({ id: 'nova', data: '2027-01-20', cartaoId: 'cartao-1' })
    const depoisFora = aplicarPlano(dados, { inserir: { contas: [fora] }, atualizar: [] })
    expect(() => garantirFaturasPagasIntactas(dados, depoisFora, hoje)).not.toThrow()
  })

  it('mudar só descrição, categoria, dono ou emprestado para continua liberado', () => {
    for (const escopo of ['este', 'proximos', 'todos'] as const) {
      expect(() =>
        editarEConferir(
          dados,
          'conta-1',
          1,
          { descricao: 'Sofá', categoriaId: 'cat-x', dono: 'yasmin@x.com', emprestadoPara: 'p' },
          escopo,
          hoje,
        ),
      ).not.toThrow()
    }
  })

  it('conta fora do cartão nunca é recusada', () => {
    const semCartao = dadosVazios({ contas: [umaConta()] })
    expect(() =>
      editarEConferir(semCartao, 'conta-1', 1, { apagadoEm: hoje }, 'todos', hoje),
    ).not.toThrow()
  })
})

describe('aplicarPlano', () => {
  it('insere os itens novos e atualiza campos, limpando os undefined', () => {
    const conta = umaConta({ ateMes: '2027-05' })
    const dados = dadosVazios({ contas: [conta] })
    const nova = umaConta({ id: 'conta-2' })

    const resultado = aplicarPlano(dados, {
      inserir: { contas: [nova] },
      atualizar: [
        { aba: 'contas', id: 'conta-1', campos: { descricao: 'Sofá', ateMes: undefined } },
      ],
    })

    expect(resultado.contas).toHaveLength(2)
    expect(resultado.contas[0]).toEqual({ ...umaConta(), descricao: 'Sofá' })
    expect('ateMes' in resultado.contas[0]).toBe(false)
    expect(resultado.contas[1]).toBe(nova)
    // não muda o original
    expect(dados.contas).toEqual([conta])
  })
})

describe('editarRegra: nome, categoria, dono e emprestado mudam em tudo', () => {
  const a = umaConta({ id: 'a', tipo: 'parcelada', parcelas: 10, valorTotal: 100000 })
  const b = umaConta({ id: 'b', origemId: 'a', tipo: 'parcelada', parcelas: 4 })
  const outra = umaConta({ id: 'outra' })
  const dados = dadosVazios({ contas: [a, b, outra] })

  it('só este com só a descrição não cria exceção vazia e renomeia a série inteira', () => {
    const plano = editarRegra(dados, 'b', 2, { descricao: 'Nova' }, 'este', agora())

    expect(plano).toEqual({
      inserir: {},
      atualizar: [
        { aba: 'contas', id: 'a', campos: { descricao: 'Nova' } },
        { aba: 'contas', id: 'b', campos: { descricao: 'Nova' } },
      ],
    })
  })

  it('só este com valor e categoria: o valor fica na exceção, a categoria vai para a série', () => {
    const plano = editarRegra(
      dados,
      'a',
      3,
      { valorTotal: 15000, categoriaId: 'cat-x', dono: 'yasmin@x.com' },
      'este',
      agora(),
    )

    expect(plano.inserir.excecoes).toEqual([
      expect.objectContaining({ contaId: 'a', indice: 3, valor: 15000 }),
    ])
    expect(plano.inserir.excecoes?.[0]).not.toHaveProperty('categoriaId')
    expect(plano.atualizar).toEqual([
      { aba: 'contas', id: 'a', campos: { categoriaId: 'cat-x', dono: 'yasmin@x.com' } },
      { aba: 'contas', id: 'b', campos: { categoriaId: 'cat-x', dono: 'yasmin@x.com' } },
    ])
  })

  it('este e os próximos com a descrição renomeia também as regras de antes', () => {
    const plano = editarRegra(dados, 'a', 3, { descricao: 'Nova' }, 'proximos', agora())

    expect(plano.inserir.contas).toEqual([expect.objectContaining({ descricao: 'Nova' })])
    expect(plano.atualizar).toEqual([
      { aba: 'contas', id: 'a', campos: { ateMes: '2027-01', descricao: 'Nova' } },
      { aba: 'contas', id: 'b', campos: { descricao: 'Nova' } },
    ])
  })
})

describe('editarRegra: o que foi editado vale mais que as exceções', () => {
  const cartao = umCartao({ id: 'nubank', diaFechamento: 3, diaVencimento: 10 })
  // 10x de R$ 300 comprado em 03/12 (1ª fatura em janeiro); a parcela 3
  // (março) tem exceção: R$ 350 e movida para maio.
  const notebook = umaConta({
    id: 'note',
    tipo: 'parcelada',
    valorTotal: 300000,
    parcelas: 10,
    data: '2026-12-03',
    cartaoId: 'nubank',
  })
  const excecao: ExcecaoParcela = {
    id: 'exc-3',
    criadoEm: '2026-12-05',
    criadoPor: 'lucas@x.com',
    contaId: 'note',
    indice: 3,
    valor: 35000,
    mesFatura: '2027-05',
  }
  const dados = dadosVazios({ cartoes: [cartao], contas: [notebook], excecoes: [excecao] })

  function parcelasDepois(plano: ReturnType<typeof editarRegra>) {
    const depois = aplicarPlano(dados, plano)
    return depois.contas.flatMap((c) => parcelasDaConta(c, depois, '2030-12'))
  }

  it('este e os próximos movendo a data: a parcela 3 vai para junho e maio fica vazio', () => {
    const plano = editarRegra(
      dados,
      'note',
      3,
      { data: dataDeCompraDaFatura('2027-06', cartao) },
      'proximos',
      agora(),
    )
    const faturas = parcelasDepois(plano).map((p) => p.mesFatura)

    expect(faturas).not.toContain('2027-05')
    expect(faturas).toContain('2027-06')
    // o valor da exceção (não mexido) continua valendo na parcela movida
    const copiada = plano.inserir.excecoes?.[0]
    expect(copiada).toMatchObject({ indice: 1, valor: 35000 })
    expect(copiada).not.toHaveProperty('mesFatura')
  })

  it('todos com valor novo: a exceção de valor deixa de valer, a de fatura fica', () => {
    const plano = editarRegra(dados, 'note', 3, { valorTotal: 400000 }, 'todos', agora())
    const terceira = parcelasDepois(plano).find((p) => p.indice === 3)

    expect(plano.atualizar).toContainEqual({
      aba: 'excecoes',
      id: 'exc-3',
      campos: { valor: undefined },
    })
    expect(terceira).toMatchObject({ valor: 40000, mesFatura: '2027-05' })
  })

  it('todos com data nova limpa a fatura das exceções e mantém o valor', () => {
    const plano = editarRegra(dados, 'note', 1, { data: '2027-01-02' }, 'todos', agora())

    expect(plano.atualizar).toContainEqual({
      aba: 'excecoes',
      id: 'exc-3',
      campos: { vencimento: undefined, mesFatura: undefined },
    })
  })

  it('exceção que só marca removida não é tocada', () => {
    const removida: ExcecaoParcela = { ...excecao, id: 'exc-r', indice: 4, removida: true }
    delete removida.valor
    delete removida.mesFatura
    const comRemovida = { ...dados, excecoes: [removida] }
    const plano = editarRegra(comRemovida, 'note', 1, { valorTotal: 400000 }, 'todos', agora())

    expect(plano.atualizar.filter((a) => a.aba === 'excecoes')).toEqual([])
  })
})

describe('editarRegra: só este compara com a parcela, não com a regra', () => {
  const streaming = umaConta({ id: 'stream', tipo: 'assinatura', valorTotal: 4000 })
  const excecao: ExcecaoParcela = {
    id: 'exc-2',
    criadoEm: '2026-12-05',
    criadoPor: 'lucas@x.com',
    contaId: 'stream',
    indice: 2,
    valor: 5000,
  }
  const dados = dadosVazios({ contas: [streaming], excecoes: [excecao] })

  it('voltar ao valor da regra limpa a exceção da parcela', () => {
    const plano = editarRegra(dados, 'stream', 2, { valorTotal: 4000 }, 'este', agora())

    expect(plano).toEqual({
      inserir: {},
      atualizar: [{ aba: 'excecoes', id: 'exc-2', campos: { valor: undefined } }],
    })
    const depois = aplicarPlano(dados, plano)
    const segunda = parcelasDaConta(streaming, depois, '2027-12').find((p) => p.indice === 2)
    expect(segunda?.valor).toBe(4000)
  })

  it('o mesmo valor que a parcela já tem não grava nada', () => {
    const plano = editarRegra(dados, 'stream', 2, { valorTotal: 5000 }, 'este', agora())
    expect(plano).toEqual({ inserir: {}, atualizar: [] })
  })

  it('valor da regra numa parcela sem exceção não cria exceção', () => {
    const plano = editarRegra(dados, 'stream', 3, { valorTotal: 4000 }, 'este', agora())
    expect(plano).toEqual({ inserir: {}, atualizar: [] })
  })
})

describe('editarRegra: este e os próximos que sobra 1 parcela', () => {
  it('a regra nova vira à vista', () => {
    const dados = dadosVazios({ contas: [parcelada] })
    const plano = editarRegra(dados, 'conta-1', 10, { descricao: 'Última' }, 'proximos', agora())

    expect(plano.inserir.contas?.[0]).toMatchObject({ tipo: 'avista', parcelas: 1 })
  })
})
