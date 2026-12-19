import { describe, expect, it } from 'vitest'
import {
  aplicarSemMexerEmFaturaPaga,
  diferencas,
  exigirValido,
  garantirNaoPaga,
  MENSAGEM_JA_PAGA,
  montarSalvar,
  novoPagamento,
  PLANO_VAZIO,
  planoInserir,
} from '@/shared/domain/contas/comandos/comum'
import {
  dadosVazios,
  umaConta,
  umaPessoa,
  umPagamento,
  umPagamentoDeFatura,
} from '@/test/shared/domain/contas/dados-de-teste'
import { agora, dadosIniciais, EMAIL, HOJE, parcelaDaLuz } from './base'

describe('diferencas', () => {
  it('traz só os campos que mudaram, fora id/criadoEm/criadoPor', () => {
    const antes = { id: 'a', criadoEm: 'x', criadoPor: 'y', nome: 'Mãe', cor: 'azul' }
    const depois = { id: 'b', criadoEm: 'z', criadoPor: 'w', nome: 'Mãe', cor: 'roxo' }
    expect(diferencas(antes, depois)).toEqual({ cor: 'roxo' })
  })

  it('campo que sumiu vem como undefined (limpa a célula)', () => {
    const campos = diferencas({ nome: 'Mãe', apelido: 'M' }, { nome: 'Mãe' })
    expect(campos).toEqual({ apelido: undefined })
    expect('apelido' in campos).toBe(true)
  })

  it('compara objetos e listas pelo conteúdo', () => {
    expect(
      diferencas({ pausas: [{ desde: '2026-12' }] }, { pausas: [{ desde: '2026-12' }] }),
    ).toEqual({})
  })
})

describe('montarSalvar', () => {
  it('sem id cria um registro novo com id, criadoEm e criadoPor de agora', () => {
    const resultado = montarSalvar(dadosVazios(), 'pessoas', { nome: 'Mãe' }, agora())

    const nova = { nome: 'Mãe', id: 'novo-1', criadoEm: HOJE, criadoPor: EMAIL }
    expect(resultado).toEqual({
      plano: { inserir: { pessoas: [nova] }, atualizar: [] },
      valor: nova,
    })
  })

  it('id que não existe cria com esse id', () => {
    const resultado = montarSalvar(dadosVazios(), 'pessoas', { id: 'p9', nome: 'Pai' }, agora())
    expect(resultado.plano.inserir.pessoas).toEqual([
      { id: 'p9', nome: 'Pai', criadoEm: HOJE, criadoPor: EMAIL },
    ])
  })

  it('existente sem mudança devolve plano vazio e o próprio registro', () => {
    const mae = umaPessoa()
    const resultado = montarSalvar(dadosVazios({ pessoas: [mae] }), 'pessoas', mae, agora())
    expect(resultado).toEqual({ plano: PLANO_VAZIO, valor: mae })
  })

  it('existente atualiza só os campos que mudaram e devolve como fica', () => {
    const mae = umaPessoa()
    const resultado = montarSalvar(
      dadosVazios({ pessoas: [mae] }),
      'pessoas',
      { ...mae, nome: 'Mamãe' },
      agora(),
    )
    expect(resultado.plano).toEqual({
      inserir: {},
      atualizar: [{ aba: 'pessoas', id: 'pessoa-1', campos: { nome: 'Mamãe' } }],
    })
    expect(resultado.valor).toEqual({ ...mae, nome: 'Mamãe' })
    expect(resultado.exclusao).toBe(false)
  })

  it('marcar apagadoEm num registro ativo é exclusão; num já apagado, não', () => {
    const mae = umaPessoa()
    const dados = dadosVazios({ pessoas: [mae] })
    expect(montarSalvar(dados, 'pessoas', { ...mae, apagadoEm: HOJE }, agora()).exclusao).toBe(true)

    const apagada = umaPessoa({ apagadoEm: '2026-12-01' })
    const outra = montarSalvar(
      dadosVazios({ pessoas: [apagada] }),
      'pessoas',
      { ...apagada, apagadoEm: HOJE },
      agora(),
    )
    expect(outra.exclusao).toBe(false)
  })
})

describe('planoInserir / novoPagamento', () => {
  it('monta o pagamento de agora e o plano que só o insere', () => {
    const alvo = { tipo: 'fatura', cartaoId: 'cartao-1', mes: '2026-12' } as const
    const pagamento = novoPagamento(agora(), alvo, 500, '2026-12-19')
    expect(pagamento).toEqual({
      id: 'novo-1',
      criadoEm: HOJE,
      criadoPor: EMAIL,
      alvo,
      valor: 500,
      data: '2026-12-19',
      quem: EMAIL,
    })
    expect(planoInserir('pagamentos', pagamento)).toEqual({
      inserir: { pagamentos: [pagamento] },
      atualizar: [],
    })
  })
})

describe('garantirNaoPaga', () => {
  it('recusa parcela que já tem pagamento', () => {
    const dados = dadosIniciais({
      pagamentos: [umPagamento({ alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 } })],
    })
    expect(() => garantirNaoPaga(parcelaDaLuz, dados, HOJE)).toThrow(MENSAGEM_JA_PAGA)
  })

  it('deixa passar parcela sem pagamento ou com pagamento apagado', () => {
    expect(() => garantirNaoPaga(parcelaDaLuz, dadosIniciais(), HOJE)).not.toThrow()
    const apagado = umPagamento({
      alvo: { tipo: 'parcela', contaId: 'luz', indice: 1 },
      apagadoEm: '2026-12-19',
    })
    expect(() =>
      garantirNaoPaga(parcelaDaLuz, dadosIniciais({ pagamentos: [apagado] }), HOJE),
    ).not.toThrow()
  })
})

describe('exigirValido', () => {
  it('lança a mensagem da validação que falhou', () => {
    expect(() => exigirValido({ ok: true })).not.toThrow()
    expect(() => exigirValido({ ok: false, mensagem: 'Não pode.' })).toThrow('Não pode.')
  })
})

describe('aplicarSemMexerEmFaturaPaga', () => {
  it('devolve os dados depois do plano quando nenhuma fatura paga muda', () => {
    const nova = umaConta({ id: 'nova', data: '2026-12-18' })
    const depois = aplicarSemMexerEmFaturaPaga(dadosIniciais(), planoInserir('contas', nova), HOJE)
    expect(depois.contas.map((c) => c.id)).toEqual(['compra', 'luz', 'nova'])
  })

  it('recusa plano que muda o total de uma fatura paga', () => {
    const dados = dadosIniciais({ pagamentos: [umPagamentoDeFatura({ valor: 10000 })] })
    const plano = {
      inserir: {},
      atualizar: [{ aba: 'contas' as const, id: 'compra', campos: { valorTotal: 5000 } }],
    }
    expect(() => aplicarSemMexerEmFaturaPaga(dados, plano, HOJE)).toThrow(
      'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.',
    )
  })
})
