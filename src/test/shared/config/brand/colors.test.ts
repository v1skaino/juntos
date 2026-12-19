import { describe, expect, it } from 'vitest'
import { BRAND_COLORS } from '@/shared/config/brand/colors'
import { TEMAS } from '@/shared/config/brand/temas'

describe('BRAND_COLORS', () => {
  it('paleta tem os hex do manual', () => {
    expect(BRAND_COLORS).toEqual({
      coral1: '#E5604D',
      coral2: '#EE8463',
      coral3: '#F6B394',
      coral4: '#FCE3DA',
      marinho: '#2E3A59',
      fundo: '#FBF7F5',
      vencida: '#A63446',
      paga: '#3B8C6E',
      textoSecundario: '#6B7287',
      divisoria: '#F0E6E1',
    })
  })

  it('vencida e paga não repetem nenhum tom de coral', () => {
    const corais = [
      BRAND_COLORS.coral1,
      BRAND_COLORS.coral2,
      BRAND_COLORS.coral3,
      BRAND_COLORS.coral4,
    ]

    expect(corais).not.toContain(BRAND_COLORS.vencida)
    expect(corais).not.toContain(BRAND_COLORS.paga)
  })

  it('as cores do build (PWA) são as do Coral, o tema padrão', () => {
    const { coral } = TEMAS

    expect([
      BRAND_COLORS.coral1,
      BRAND_COLORS.coral2,
      BRAND_COLORS.coral3,
      BRAND_COLORS.coral4,
    ]).toEqual(coral.onda)
    expect(BRAND_COLORS.marinho).toBe(coral.forte)
    expect(BRAND_COLORS.fundo).toBe(coral.fundo)
  })
})
