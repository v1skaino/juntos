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
    const resultado = salvarRecebimento(dados, { ...umRecebimento(), valor: 160000 }, agora())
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
