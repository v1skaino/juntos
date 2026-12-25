import { describe, expect, it } from 'vitest'
import {
  pausarRecebimento,
  receber,
  retomarRecebimento,
  salvarEntrada,
  salvarRecebimento,
} from '@/shared/domain/contas/comandos'
import { aplicarPlano } from '@/shared/domain/contas/editar-regra'
import { recebimentosDoMes } from '@/shared/domain/contas/ocorrencias'
import { resumoDoMes } from '@/shared/domain/contas/resumo'
import type { Centavos, DadosContas, Recebimento } from '@/shared/domain/contas/types'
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
  // R$ 1.500 desde outubro/2026.
  const base = umRecebimento({ desdeMes: '2026-10' })
  const MESES = ['2026-11', '2026-12', '2027-01', '2027-05']

  // Valor esperado em cada mês de MESES ([] = não aparece).
  function valores(dados: DadosContas): Centavos[][] {
    return MESES.map((m) => recebimentosDoMes(dados, m).map((o) => o.valor))
  }
  function regra(dados: DadosContas, id: string): Recebimento {
    return dados.recebimentos.find((r) => r.id === id) as Recebimento
  }

  const inicial = () => dadosVazios({ recebimentos: [base] })

  // Dezembro "Só este mês" R$ 60.
  function comEsteMes() {
    const d = inicial()
    return aplicarPlano(
      d,
      salvarRecebimento(d, { ...base, valor: 6000 }, 'este', '2026-12', agora()).plano,
    )
  }
  // Depois, dezembro "Este e os próximos" R$ 70.
  function comProximos() {
    const d = comEsteMes()
    const r = salvarRecebimento(
      d,
      { ...regra(d, 'rec-1'), valor: 7000 },
      'proximos',
      '2026-12',
      agora(),
    )
    return aplicarPlano(d, r.plano)
  }

  it('"este" é um ajuste do mês na mesma regra: nov 1.500, dez 60, jan 1.500', () => {
    const d = inicial()
    const r = salvarRecebimento(d, { ...base, valor: 6000 }, 'este', '2026-12', agora())
    expect(r.plano).toEqual({
      inserir: {},
      atualizar: [
        {
          aba: 'recebimentos',
          id: 'rec-1',
          campos: { valoresPorMes: [{ mes: '2026-12', valor: 6000 }] },
        },
      ],
    })
    expect(valores(comEsteMes())).toEqual([[150000], [6000], [150000], [150000]])
  })

  it('"este" compara com o valor do mês; voltar ao valor da regra tira o ajuste', () => {
    const r = umRecebimento({
      desdeMes: '2026-10',
      valor: 7000,
      valoresPorMes: [
        { mes: '2026-12', valor: 500 },
        { mes: '2027-01', valor: 100 },
      ],
    })
    const d = dadosVazios({ recebimentos: [r] })
    const volta = salvarRecebimento(d, { ...r, valor: 7000 }, 'este', '2027-01', agora())
    expect(volta.plano.atualizar).toEqual([
      {
        aba: 'recebimentos',
        id: 'rec-1',
        campos: { valoresPorMes: [{ mes: '2026-12', valor: 500 }] },
      },
    ])
    const depois = aplicarPlano(d, volta.plano)
    expect(recebimentosDoMes(depois, '2027-01')[0].valor).toBe(7000)
    expect(recebimentosDoMes(depois, '2026-12')[0].valor).toBe(500)

    // O mesmo valor que o mês já tem: nada a gravar.
    expect(
      salvarRecebimento(d, { ...r, valor: 100 }, 'este', '2027-01', agora()).plano.atualizar,
    ).toEqual([])

    // Último ajuste tirado: a coluna fica vazia.
    const so = umRecebimento({ valor: 7000, valoresPorMes: [{ mes: '2027-01', valor: 100 }] })
    const limpo = salvarRecebimento(
      dadosVazios({ recebimentos: [so] }),
      { ...so, valor: 7000 },
      'este',
      '2027-01',
      agora(),
    )
    expect(limpo.plano.atualizar[0].campos).toEqual({ valoresPorMes: undefined })
  })

  it('"este" de novo no mesmo mês troca o ajuste', () => {
    const d = comEsteMes()
    const r = salvarRecebimento(
      d,
      { ...regra(d, 'rec-1'), valor: 6500 },
      'este',
      '2026-12',
      agora(),
    )
    expect(valores(aplicarPlano(d, r.plano))[1]).toEqual([6500])
  })

  it('depois, "proximos" R$ 70 em dez: dez 70, jan 70, mai 70; nov continua 1.500', () => {
    const d = comProximos()
    expect(valores(d)).toEqual([[150000], [7000], [7000], [7000]])
    const nova = d.recebimentos.find((r) => r.origemId === 'rec-1') as Recebimento
    expect(nova).toMatchObject({ id: 'novo-1', desdeMes: '2026-12', valor: 7000 })
    expect('valoresPorMes' in nova).toBe(false)
    expect(regra(d, 'rec-1').encerradoDesde).toBe('2026-12')
  })

  it('"proximos" leva as entradas marcadas dali em diante para a regra nova', () => {
    const d = dadosVazios({
      recebimentos: [base],
      entradas: [
        umaEntrada({ id: 'e-nov', recebimentoId: 'rec-1', mesRecebimento: '2026-11' }),
        umaEntrada({ id: 'e-jan', recebimentoId: 'rec-1', mesRecebimento: '2027-01' }),
      ],
    })
    const r = salvarRecebimento(d, { ...base, valor: 7000 }, 'proximos', '2026-12', agora())
    expect(r.plano.atualizar).toContainEqual({
      aba: 'entradas',
      id: 'e-jan',
      campos: { recebimentoId: 'novo-1' },
    })
    expect(r.plano.atualizar.some((a) => a.id === 'e-nov')).toBe(false)
  })

  it('"proximos" a partir do primeiro mês muda a regra no lugar', () => {
    const d = inicial()
    const r = salvarRecebimento(d, { ...base, valor: 7000 }, 'proximos', '2026-10', agora())
    expect(r.plano).toEqual({
      inserir: {},
      atualizar: [{ aba: 'recebimentos', id: 'rec-1', campos: { valor: 7000 } }],
    })
  })

  it('apagar "proximos" em dez (pela regra antiga ou pela nova): nada de dez em diante', () => {
    const d = comProximos()
    for (const id of ['rec-1', 'novo-1']) {
      const r = salvarRecebimento(
        d,
        { ...regra(d, id), apagadoEm: HOJE },
        'proximos',
        '2026-12',
        agora(),
      )
      expect(r.exclusao).toBe(true)
      expect(valores(aplicarPlano(d, r.plano))).toEqual([[150000], [], [], []])
    }
  })

  it('apagar "este" grava o mês como "não vem" (ajuste de R$ 0), sem pausa', () => {
    const d = comProximos()
    const soEste = salvarRecebimento(
      d,
      { ...regra(d, 'novo-1'), apagadoEm: HOJE },
      'este',
      '2027-01',
      agora(),
    )
    expect(soEste.plano.atualizar).toEqual([
      {
        aba: 'recebimentos',
        id: 'novo-1',
        campos: { valoresPorMes: [{ mes: '2027-01', valor: 0 }] },
      },
    ])
    const depois = aplicarPlano(d, soEste.plano)
    expect(regra(depois, 'novo-1').pausas).toBeUndefined()

    // "Voltar a receber" (retomar no mês) tira o "não vem".
    const deVolta = aplicarPlano(depois, retomarRecebimento(depois, 'novo-1', '2027-01').plano)
    expect(valores(deVolta)).toEqual(valores(d))
    expect(regra(deVolta, 'novo-1').valoresPorMes).toBeUndefined()
  })

  it('apagar "este" tira o mês; "todos" apaga a cadeia inteira', () => {
    const d = comProximos()
    const soEste = salvarRecebimento(
      d,
      { ...regra(d, 'novo-1'), apagadoEm: HOJE },
      'este',
      '2027-01',
      agora(),
    )
    expect(soEste.exclusao).toBe(true)
    expect(valores(aplicarPlano(d, soEste.plano))).toEqual([[150000], [7000], [], [7000]])

    const todos = salvarRecebimento(
      d,
      { ...regra(d, 'novo-1'), apagadoEm: HOJE },
      'todos',
      '2027-01',
      agora(),
    )
    expect(todos.exclusao).toBe(true)
    expect(valores(aplicarPlano(d, todos.plano))).toEqual([[], [], [], []])
  })

  it('"proximos" e depois "todos": nome, categoria e dono mudam a cadeia; o valor, só a regra', () => {
    const d = comProximos()
    const r = salvarRecebimento(
      d,
      { ...regra(d, 'novo-1'), descricao: 'Studio Lume', dono: 'yasmin@x.com', valor: 8000 },
      'todos',
      '2027-01',
      agora(),
    )
    const depois = aplicarPlano(d, r.plano)
    expect(valores(depois)).toEqual([[150000], [8000], [8000], [8000]])
    for (const m of MESES) {
      expect(recebimentosDoMes(depois, m)[0].recebimento).toMatchObject({
        descricao: 'Studio Lume',
        dono: 'yasmin@x.com',
      })
    }
  })

  it('"proximos" mais cedo vale também para as regras que vêm depois na cadeia', () => {
    const d = comProximos()
    const r = salvarRecebimento(
      d,
      { ...regra(d, 'rec-1'), valor: 9000 },
      'proximos',
      '2026-11',
      agora(),
    )
    expect(valores(aplicarPlano(d, r.plano))).toEqual([[9000], [9000], [9000], [9000]])
  })

  it('"este" antes do início é recusado; "este" só muda o valor', () => {
    const d = inicial()
    expect(() => salvarRecebimento(d, { ...base, valor: 1 }, 'este', '2026-09', agora())).toThrow(
      'Esse recebimento ainda não valia nesse mês.',
    )
    expect(() =>
      salvarRecebimento(d, { ...base, descricao: 'Outro' }, 'este', '2026-12', agora()),
    ).toThrow(
      'Só este mês muda só o valor. Para mudar o resto, escolha "Este e os próximos" ou "Todos os meses".',
    )
  })

  it('"proximos" antes do início muda a regra no lugar (não cria regra antes dela)', () => {
    const d = inicial()
    const r = salvarRecebimento(d, { ...base, valor: 7000 }, 'proximos', '2026-09', agora())
    expect(r.plano.inserir).toEqual({})
    expect(valores(aplicarPlano(d, r.plano))).toEqual([[7000], [7000], [7000], [7000]])
  })

  it('sem mudança não grava nada; recebimento novo ignora o escopo', () => {
    expect(salvarRecebimento(inicial(), base, 'este', '2026-12', agora()).plano).toEqual({
      inserir: {},
      atualizar: [],
    })
    const novo = salvarRecebimento(
      dadosVazios(),
      { ...umRecebimento(), id: undefined },
      'proximos',
      '2026-12',
      agora(),
    )
    expect(novo.plano.inserir.recebimentos).toHaveLength(1)
  })
})

describe('salvarRecebimento: mudar o valor mantém os meses que não vêm', () => {
  const base = umRecebimento({ desdeMes: '2027-01' })
  const HOJE_MARCO = '2027-03-20'
  const doMes = (d: DadosContas, m: string) => recebimentosDoMes(d, m).map((o) => o.valor)
  function apagarSo(d: DadosContas, id: string, mes: string): DadosContas {
    const r = d.recebimentos.find((x) => x.id === id) as Recebimento
    return aplicarPlano(
      d,
      salvarRecebimento(d, { ...r, apagadoEm: HOJE }, 'este', mes, agora()).plano,
    )
  }

  it('"todos" com R$ 2.000 a partir de março: fevereiro continua não vem, sem atraso', () => {
    const d = apagarSo(dadosVazios({ recebimentos: [base] }), 'rec-1', '2027-02')
    const r = salvarRecebimento(d, { ...base, valor: 200000 }, 'todos', '2027-03', agora())
    const depois = aplicarPlano(d, r.plano)
    expect(doMes(depois, '2027-02')).toEqual([])
    expect(doMes(depois, '2027-03')).toEqual([200000])
    const atrasados = resumoDoMes(depois, '2027-03', 'casal', HOJE_MARCO)
      .atencao.filter((a) => a.tipo === 'recebimento-atrasado')
      .map((a) => a.id)
    expect(atrasados).not.toContain('rec-1:2027-02')
  })

  it('"proximos" a partir de março com um não vem em maio: maio continua de fora', () => {
    const d = apagarSo(dadosVazios({ recebimentos: [base] }), 'rec-1', '2027-05')
    const r = salvarRecebimento(d, { ...base, valor: 200000 }, 'proximos', '2027-03', agora())
    const depois = aplicarPlano(d, r.plano)
    expect(doMes(depois, '2027-02')).toEqual([150000])
    expect(doMes(depois, '2027-04')).toEqual([200000])
    expect(doMes(depois, '2027-05')).toEqual([])
  })

  it('"proximos" mantém o não vem de antes na regra antiga', () => {
    const d = apagarSo(dadosVazios({ recebimentos: [base] }), 'rec-1', '2027-02')
    const r = salvarRecebimento(d, { ...base, valor: 200000 }, 'proximos', '2027-03', agora())
    const depois = aplicarPlano(d, r.plano)
    expect(doMes(depois, '2027-02')).toEqual([])
    expect(doMes(depois, '2027-03')).toEqual([200000])
  })

  it('"proximos" no primeiro mês da regra (muda no lugar) mantém o não vem', () => {
    const d = apagarSo(dadosVazios({ recebimentos: [base] }), 'rec-1', '2027-02')
    const r = salvarRecebimento(d, { ...base, valor: 200000 }, 'proximos', '2027-01', agora())
    const depois = aplicarPlano(d, r.plano)
    expect(doMes(depois, '2027-01')).toEqual([200000])
    expect(doMes(depois, '2027-02')).toEqual([])
  })
})

describe('pausarRecebimento / retomarRecebimento', () => {
  const base = umRecebimento({ desdeMes: '2026-10' })
  const MESES = ['2026-11', '2026-12', '2027-01', '2027-05']
  function valores(dados: DadosContas): Centavos[][] {
    return MESES.map((m) => recebimentosDoMes(dados, m).map((o) => o.valor))
  }
  // Cadeia: R$ 1.500 até nov, R$ 70 de dez em diante.
  function cadeia() {
    const d = dadosVazios({ recebimentos: [base] })
    return aplicarPlano(
      d,
      salvarRecebimento(d, { ...base, valor: 7000 }, 'proximos', '2026-12', agora()).plano,
    )
  }

  it('pausar em dez: pausado de dez em diante em toda a cadeia', () => {
    const d = cadeia()
    const pausado = aplicarPlano(d, pausarRecebimento(d, 'rec-1', '2026-12').plano)
    expect(valores(pausado)).toEqual([[150000], [], [], []])
  })

  it('retomar em jan volta de jan em diante; dez continua pausado', () => {
    const d = cadeia()
    const pausado = aplicarPlano(d, pausarRecebimento(d, 'novo-1', '2026-12').plano)
    const retomado = aplicarPlano(pausado, retomarRecebimento(pausado, 'novo-1', '2027-01').plano)
    expect(valores(retomado)).toEqual([[150000], [], [7000], [7000]])
  })

  it('retomar converte o pausadoDesde legado e não mexe em pausa de um mês mais à frente', () => {
    const r = umRecebimento({
      desdeMes: '2026-10',
      pausadoDesde: '2026-11',
      pausas: [{ desde: '2027-05', ate: '2027-06' }],
    })
    const d = dadosVazios({ recebimentos: [r] })
    const plano = retomarRecebimento(d, 'rec-1', '2026-12').plano
    expect(plano.atualizar).toEqual([
      {
        aba: 'recebimentos',
        id: 'rec-1',
        campos: {
          pausas: [
            { desde: '2027-05', ate: '2027-06' },
            { desde: '2026-11', ate: '2026-12' },
          ],
          pausadoDesde: undefined,
        },
      },
    ])
    expect(valores(aplicarPlano(d, plano))).toEqual([[], [150000], [150000], []])
  })

  it('pausar o que já está pausado não grava nada', () => {
    const d = dadosVazios({ recebimentos: [umRecebimento({ pausas: [{ desde: '2026-12' }] })] })
    expect(pausarRecebimento(d, 'rec-1', '2027-01').plano.atualizar).toEqual([])
  })
})
