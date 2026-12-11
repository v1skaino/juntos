import { describe, expect, it } from 'vitest'
import { CAMADAS, desenharOnda, POSES } from '@/shared/components/cena-ondas/poses'
import { BRAND_COLORS } from '@/shared/config/brand/colors'

describe('poses da cena', () => {
  it('poses têm os deslocamentos do protótipo', () => {
    expect(POSES).toEqual({
      login: [0, 0, 0, 0],
      acesso: [-50, -90, -130, -170],
      topo: [-195, -280, -360, -420],
      ajustes: [-160, -245, -312, -355],
    })
  })

  it('camadas seguem o protótipo: cor, linha-base, amplitude e deriva', () => {
    expect(CAMADAS).toEqual([
      { cor: BRAND_COLORS.coral2, base: 300, amplitude: 26, deriva: 16, inversa: false },
      { cor: BRAND_COLORS.coral3, base: 420, amplitude: 22, deriva: 20, inversa: true },
      { cor: BRAND_COLORS.coral4, base: 530, amplitude: 18, deriva: 22, inversa: false },
      { cor: BRAND_COLORS.fundo, base: 620, amplitude: 14, deriva: 24, inversa: true },
    ])
  })

  it('onda repete a cada 340 e preenche até y=1500', () => {
    expect(desenharOnda(300, 26)).toBe(
      'M0 300 Q85 274 170 300 T340 300 T510 300 T680 300 L680 1500 L0 1500 Z',
    )
  })
})
