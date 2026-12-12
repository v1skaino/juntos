import { describe, expect, it } from 'vitest'
import {
  compararDatas,
  diaAjustado,
  mesDe,
  somarMeses,
  ultimosMeses,
} from '@/shared/domain/contas/datas'

describe('diaAjustado', () => {
  it('ajusta 31 de fevereiro para 28 em ano comum', () => {
    expect(diaAjustado(2026, 2, 31)).toBe('2026-02-28')
  })

  it('ajusta 31 de fevereiro para 29 em ano bissexto', () => {
    expect(diaAjustado(2024, 2, 31)).toBe('2024-02-29')
  })

  it('mantém o dia quando ele existe no mês', () => {
    expect(diaAjustado(2026, 1, 15)).toBe('2026-01-15')
  })
})

describe('somarMeses', () => {
  it('atravessa o ano para a frente', () => {
    expect(somarMeses('2026-12', 1)).toBe('2027-01')
  })

  it('atravessa o ano para trás', () => {
    expect(somarMeses('2027-01', -2)).toBe('2026-11')
  })
})

describe('mesDe', () => {
  it('extrai o mês de uma data', () => {
    expect(mesDe('2026-03-15')).toBe('2026-03')
  })
})

describe('compararDatas', () => {
  it('devolve negativo quando a primeira data é anterior', () => {
    expect(compararDatas('2026-01-01', '2026-02-01')).toBeLessThan(0)
  })

  it('devolve positivo quando a primeira data é posterior', () => {
    expect(compararDatas('2026-02-01', '2026-01-01')).toBeGreaterThan(0)
  })

  it('devolve zero quando as datas são iguais', () => {
    expect(compararDatas('2026-01-01', '2026-01-01')).toBe(0)
  })
})

describe('ultimosMeses', () => {
  it('devolve os meses anteriores sem incluir o mês atual', () => {
    expect(ultimosMeses('2026-03', 3)).toEqual(['2025-12', '2026-01', '2026-02'])
  })

  it('atravessa o ano ao voltar', () => {
    expect(ultimosMeses('2026-01', 2)).toEqual(['2025-11', '2025-12'])
  })
})
