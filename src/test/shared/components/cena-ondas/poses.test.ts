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

  it('onda repete a cada 340 de x=-1700 a x=2040 e preenche até y=1500', () => {
    const onda = desenharOnda(300, 26)

    expect(onda.startsWith('M-1700 300 Q-1615 274 -1530 300 T-1360 300 T-1190 300')).toBe(true)
    expect(onda.endsWith('T1870 300 T2040 300 L2040 1500 L-1700 1500 Z')).toBe(true)
    // um T a cada meio período, do primeiro Q até x=2040
    expect(onda.match(/T/g)).toHaveLength((2040 + 1700) / 170 - 1)
  })
})
