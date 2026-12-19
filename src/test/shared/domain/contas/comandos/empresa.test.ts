import { describe, expect, it } from 'vitest'
import { marcarDasn, salvarEmpresa } from '@/shared/domain/contas/comandos'
import type { EntregaDasn } from '@/shared/domain/contas/types'
import { dadosVazios, umaEmpresa } from '@/test/shared/domain/contas/dados-de-teste'
import { agora, EMAIL, HOJE } from './base'

const entrega = (mudancas: Partial<EntregaDasn> = {}): EntregaDasn => ({
  id: 'dasn-1',
  criadoEm: '2026-12-01',
  criadoPor: 'lucas@x.com',
  empresaId: 'emp-1',
  ano: 2026,
  entregueEm: '2026-12-01',
  ...mudancas,
})

describe('salvarEmpresa', () => {
  it('empresa existente atualiza só o que mudou', () => {
    const dados = dadosVazios({ empresas: [umaEmpresa()] })
    expect(salvarEmpresa(dados, { ...umaEmpresa(), dasValor: 8000 }, agora()).plano).toEqual({
      inserir: {},
      atualizar: [{ aba: 'empresas', id: 'emp-1', campos: { dasValor: 8000 } }],
    })
  })
})

describe('marcarDasn', () => {
  it('insere a entrega da DASN do ano', () => {
    expect(marcarDasn(dadosVazios(), 'emp-1', 2026, '2026-12-19', agora())).toEqual({
      plano: {
        inserir: {
          entregasDasn: [
            {
              id: 'novo-1',
              criadoEm: HOJE,
              criadoPor: EMAIL,
              empresaId: 'emp-1',
              ano: 2026,
              entregueEm: '2026-12-19',
            },
          ],
        },
        atualizar: [],
      },
    })
  })

  it('já entregue no ano não tem nada a gravar', () => {
    const dados = dadosVazios({ entregasDasn: [entrega()] })
    expect(marcarDasn(dados, 'emp-1', 2026, HOJE, agora())).toEqual({
      plano: { inserir: {}, atualizar: [] },
    })
  })

  it('entrega apagada, de outro ano ou de outra empresa não conta', () => {
    const dados = dadosVazios({
      entregasDasn: [
        entrega({ id: 'a', apagadoEm: '2026-12-02' }),
        entrega({ id: 'b', ano: 2025 }),
        entrega({ id: 'c', empresaId: 'emp-2' }),
      ],
    })
    expect(marcarDasn(dados, 'emp-1', 2026, HOJE, agora()).plano.inserir.entregasDasn).toHaveLength(
      1,
    )
  })
})
