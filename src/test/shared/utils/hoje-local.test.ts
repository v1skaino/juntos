import { describe, expect, it, vi } from 'vitest'
import { hojeLocal } from '@/shared/utils/hoje-local'

describe('hojeLocal', () => {
  it('devolve a data local (não UTC) no formato YYYY-MM-DD', () => {
    // Horário que, em UTC, já viraria o dia seguinte (23h em UTC-3 é
    // 02h do dia seguinte em UTC) — prova que a função usa os getters
    // locais (getFullYear/getMonth/getDate), nunca toISOString/slice.
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 2, 15, 23, 30, 0)) // 15/mar/2026, horário local

    expect(hojeLocal()).toBe('2026-03-15')

    vi.useRealTimers()
  })

  it('preenche mês e dia com zero à esquerda', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 5))

    expect(hojeLocal()).toBe('2026-01-05')

    vi.useRealTimers()
  })
})
