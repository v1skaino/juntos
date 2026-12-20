import { describe, expect, it } from 'vitest'
import { receber, salvarEntrada, salvarRecebimento } from '@/shared/domain/contas/comandos'
import { dadosVazios, umaEntrada, umRecebimento } from '@/test/shared/domain/contas/dados-de-teste'
import { agora, EMAIL, HOJE } from './base'

describe('salvarEntrada / salvarRecebimento', () => {
  it('entrada nova é inserida com os campos de registro', () => {
    const resultado = salvarEntrada(dadosVazios(), { ...umaEntrada(), id: undefined }, agora())
    expect(resultado.plano.inserir.entradas).toEqual([
      { ...umaEntrada(), id: 'novo-1', criadoEm: HOJE, criadoPor: EMAIL },
    ])
  })

  it('recebimento existente atualiza só o que mudou', () => {
    const dados = dadosVazios({ recebimentos: [umRecebimento()] })
    const resultado = salvarRecebimento(
      dados,
      { ...umRecebimento(), valor: 160000 },
      undefined,
      undefined,
      agora(),
    )
    expect(resultado.plano.atualizar).toEqual([
      { aba: 'recebimentos', id: 'rec-1', campos: { valor: 160000 } },
    ])
    expect(resultado.valor).toEqual({ ...umRecebimento(), valor: 160000 })
  })
})

describe('receber', () => {
  it('vira uma entrada ligada ao recebimento e ao mês', () => {
    const dados = dadosVazios({ recebimentos: [umRecebimento({ empresaId: 'emp-1' })] })
    expect(receber(dados, 'rec-1', '2026-12', 155000, '2026-12-06', agora())).toEqual({
      plano: {
        inserir: {
          entradas: [
            {
              id: 'novo-1',
              criadoEm: HOJE,
              criadoPor: EMAIL,
              descricao: 'Cliente X',
              valor: 155000,
              data: '2026-12-06',
              dono: 'lucas@x.com',
              categoriaId: 'cat-salario',
              empresaId: 'emp-1',
              recebimentoId: 'rec-1',
              mesRecebimento: '2026-12',
            },
          ],
        },
        atualizar: [],
      },
    })
  })

  it('sem empresa a entrada não leva empresaId', () => {
    const dados = dadosVazios({ recebimentos: [umRecebimento()] })
    const [entrada] =
      receber(dados, 'rec-1', '2026-12', 1, HOJE, agora()).plano.inserir.entradas ?? []
    expect('empresaId' in entrada).toBe(false)
  })

  it('recebimento já marcado neste mês é recusado', () => {
    const dados = dadosVazios({
      recebimentos: [umRecebimento()],
      entradas: [umaEntrada({ recebimentoId: 'rec-1', mesRecebimento: '2026-12' })],
    })
    expect(() => receber(dados, 'rec-1', '2026-12', 150000, HOJE, agora())).toThrow(
      'Esse recebimento já foi marcado neste mês.',
    )
  })

  it('marcado em outro mês, ou com a entrada apagada, pode marcar de novo', () => {
    const dados = dadosVazios({
      recebimentos: [umRecebimento()],
      entradas: [
        umaEntrada({ id: 'e1', recebimentoId: 'rec-1', mesRecebimento: '2026-11' }),
        umaEntrada({
          id: 'e2',
          recebimentoId: 'rec-1',
          mesRecebimento: '2026-12',
          apagadoEm: '2026-12-10',
        }),
      ],
    })
    expect(() => receber(dados, 'rec-1', '2026-12', 150000, HOJE, agora())).not.toThrow()
  })

  it('recebimento que não existe (ou apagado) é recusado', () => {
    const dados = dadosVazios({ recebimentos: [umRecebimento({ apagadoEm: '2026-12-01' })] })
    expect(() => receber(dados, 'rec-1', '2026-12', 1, HOJE, agora())).toThrow(
      'Recebimento rec-1 não encontrado',
    )
  })
})

describe('salvarRecebimento com escopo', () => {
  const desdeOut = umRecebimento({ desdeMes: '2026-10' })
  const marcadas = [
    umaEntrada({ id: 'e-nov', recebimentoId: 'rec-1', mesRecebimento: '2026-11' }),
    umaEntrada({ id: 'e-dez', recebimentoId: 'rec-1', mesRecebimento: '2026-12' }),
    umaEntrada({ id: 'e-jan', recebimentoId: 'rec-1', mesRecebimento: '2027-01' }),
  ]
  const dados = () => dadosVazios({ recebimentos: [desdeOut], entradas: marcadas })

  it('"todos" (ou sem escopo) muda a regra inteira', () => {
    const r = salvarRecebimento(
      dados(),
      { ...desdeOut, valor: 160000 },
      'todos',
      '2026-12',
      agora(),
    )
    expect(r.plano).toEqual({
      inserir: {},
      atualizar: [{ aba: 'recebimentos', id: 'rec-1', campos: { valor: 160000 } }],
    })
  })

  it('"proximos" encerra a regra antes do mês e cria outra a partir dele, levando as entradas', () => {
    const r = salvarRecebimento(
      dados(),
      { ...desdeOut, valor: 160000 },
      'proximos',
      '2026-12',
      agora(),
    )
    expect(r.plano.inserir.recebimentos).toEqual([
      {
        ...desdeOut,
        id: 'novo-1',
        criadoEm: HOJE,
        criadoPor: EMAIL,
        valor: 160000,
        desdeMes: '2026-12',
      },
    ])
    expect(r.plano.atualizar).toEqual([
      { aba: 'recebimentos', id: 'rec-1', campos: { encerradoDesde: '2026-12' } },
      { aba: 'entradas', id: 'e-dez', campos: { recebimentoId: 'novo-1' } },
      { aba: 'entradas', id: 'e-jan', campos: { recebimentoId: 'novo-1' } },
    ])
    expect(r.exclusao).toBeFalsy()
  })

  it('"proximos" a partir do primeiro mês vale como "todos"', () => {
    const r = salvarRecebimento(
      dados(),
      { ...desdeOut, valor: 160000 },
      'proximos',
      '2026-10',
      agora(),
    )
    expect(r.plano.inserir).toEqual({})
    expect(r.plano.atualizar).toEqual([
      { aba: 'recebimentos', id: 'rec-1', campos: { valor: 160000 } },
    ])
  })

  it('"este" corta a regra: antes, o mês com a mudança e depois igual', () => {
    const r = salvarRecebimento(dados(), { ...desdeOut, valor: 90000 }, 'este', '2026-12', agora())
    expect(r.plano.inserir.recebimentos).toEqual([
      {
        ...desdeOut,
        id: 'novo-1',
        criadoEm: HOJE,
        criadoPor: EMAIL,
        valor: 90000,
        desdeMes: '2026-12',
        encerradoDesde: '2027-01',
      },
      { ...desdeOut, id: 'novo-2', criadoEm: HOJE, criadoPor: EMAIL, desdeMes: '2027-01' },
    ])
    expect(r.plano.atualizar).toEqual([
      { aba: 'recebimentos', id: 'rec-1', campos: { encerradoDesde: '2026-12' } },
      { aba: 'entradas', id: 'e-dez', campos: { recebimentoId: 'novo-1' } },
      { aba: 'entradas', id: 'e-jan', campos: { recebimentoId: 'novo-2' } },
    ])
  })

  it('"este" no último mês de uma regra encerrada não cria a continuação', () => {
    const encerrado = umRecebimento({ desdeMes: '2026-10', encerradoDesde: '2027-01' })
    const r = salvarRecebimento(
      dadosVazios({ recebimentos: [encerrado] }),
      { ...encerrado, valor: 90000 },
      'este',
      '2026-12',
      agora(),
    )
    expect(r.plano.inserir.recebimentos).toHaveLength(1)
  })

  it('sem mudança não grava nada', () => {
    const r = salvarRecebimento(dados(), desdeOut, 'este', '2026-12', agora())
    expect(r.plano).toEqual({ inserir: {}, atualizar: [] })
  })

  it('apagar "este" pausa só o mês; "proximos" encerra; ambos podem ser desfeitos', () => {
    const apagado = { ...desdeOut, apagadoEm: HOJE }
    const soEste = salvarRecebimento(dados(), apagado, 'este', '2026-12', agora())
    expect(soEste.plano.atualizar).toEqual([
      {
        aba: 'recebimentos',
        id: 'rec-1',
        campos: { pausas: [{ desde: '2026-12', ate: '2027-01' }] },
      },
    ])
    expect(soEste.exclusao).toBe(true)

    const proximos = salvarRecebimento(dados(), apagado, 'proximos', '2026-12', agora())
    expect(proximos.plano.atualizar).toEqual([
      { aba: 'recebimentos', id: 'rec-1', campos: { encerradoDesde: '2026-12' } },
    ])
    expect(proximos.exclusao).toBe(true)

    const todos = salvarRecebimento(dados(), apagado, 'todos', '2026-12', agora())
    expect(todos.plano.atualizar).toEqual([
      { aba: 'recebimentos', id: 'rec-1', campos: { apagadoEm: HOJE } },
    ])
    expect(todos.exclusao).toBe(true)
  })

  it('recebimento novo ignora o escopo', () => {
    const r = salvarRecebimento(
      dadosVazios(),
      { ...umRecebimento(), id: undefined },
      'proximos',
      '2026-12',
      agora(),
    )
    expect(r.plano.inserir.recebimentos).toHaveLength(1)
    expect(r.plano.atualizar).toEqual([])
  })
})
