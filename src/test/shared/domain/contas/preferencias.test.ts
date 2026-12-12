import { describe, expect, it } from 'vitest'
import { temaDe } from '@/shared/domain/contas/preferencias'
import type { DadosContas, Preferencia } from '@/shared/domain/contas/types'

function makeDados(preferencias: Preferencia[]): DadosContas {
  return {
    config: { saldoInicial: 0, dataInicio: '2026-01-01' },
    pessoas: [],
    categorias: [],
    cartoes: [],
    contas: [],
    excecoes: [],
    pagamentos: [],
    ajustesFatura: [],
    entradas: [],
    recebimentos: [],
    movimentosDivida: [],
    empresas: [],
    entregasDasn: [],
    preferencias,
  }
}

describe('temaDe', () => {
  it('sem preferência o tema é coral', () => {
    const dados = makeDados([])

    expect(temaDe(dados, 'lucas@x.com')).toBe('coral')
  })

  it('devolve o tema escolhido pela pessoa', () => {
    const dados = makeDados([
      {
        id: '1',
        criadoEm: '2026-01-01T00:00:00.000Z',
        criadoPor: 'lucas@x.com',
        email: 'lucas@x.com',
        tema: 'petroleo',
      },
    ])

    expect(temaDe(dados, 'lucas@x.com')).toBe('petroleo')
  })

  it('preferência apagada conta como se não existisse', () => {
    const dados = makeDados([
      {
        id: '1',
        criadoEm: '2026-01-01T00:00:00.000Z',
        criadoPor: 'lucas@x.com',
        apagadoEm: '2026-02-01T00:00:00.000Z',
        email: 'lucas@x.com',
        tema: 'petroleo',
      },
    ])

    expect(temaDe(dados, 'lucas@x.com')).toBe('coral')
  })
})
