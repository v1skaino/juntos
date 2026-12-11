import { BRAND_COLORS } from '@/shared/config/brand/colors'

// Valores tirados dos protótipos aprovados (`docs/prototipos/*.html`), no
// sistema de coordenadas do protótipo (340 × 740).

export type Pose = 'login' | 'acesso' | 'topo' | 'ajustes'

// Deslocamento Y (px) de cada camada, na ordem Coral 2, Coral 3, Coral 4, Fundo.
export const POSES: Record<Pose, [number, number, number, number]> = {
  login: [0, 0, 0, 0],
  acesso: [-50, -90, -130, -170],
  topo: [-195, -280, -360, -420],
  ajustes: [-160, -245, -312, -355],
}

export type Camada = {
  cor: string
  // linha-base da onda (y) e altura do ponto de controle da curva
  base: number
  amplitude: number
  // duração (s) de um ciclo da deriva horizontal e o sentido dela
  deriva: number
  inversa: boolean
}

export const CAMADAS: Camada[] = [
  { cor: BRAND_COLORS.coral2, base: 300, amplitude: 26, deriva: 16, inversa: false },
  { cor: BRAND_COLORS.coral3, base: 420, amplitude: 22, deriva: 20, inversa: true },
  { cor: BRAND_COLORS.coral4, base: 530, amplitude: 18, deriva: 22, inversa: false },
  { cor: BRAND_COLORS.fundo, base: 620, amplitude: 14, deriva: 24, inversa: true },
]

export const LARGURA_CENA = 340
export const ALTURA_CENA = 740
// Preenche bem abaixo da tela para a camada continuar cobrindo a base mesmo
// quando sobe até a pose mais alta.
const FIM_PREENCHIMENTO = 1500

// Onda periódica (período 340) desenhada em duas larguras de tela: a deriva
// desliza a camada 340 para o lado e o desenho emenda sem corte.
export function desenharOnda(base: number, amplitude: number): string {
  const meio = LARGURA_CENA / 2
  const quarto = LARGURA_CENA / 4
  const largura = LARGURA_CENA * 2

  return [
    `M0 ${base}`,
    `Q${quarto} ${base - amplitude} ${meio} ${base}`,
    `T${LARGURA_CENA} ${base}`,
    `T${LARGURA_CENA + meio} ${base}`,
    `T${largura} ${base}`,
    `L${largura} ${FIM_PREENCHIMENTO}`,
    `L0 ${FIM_PREENCHIMENTO}`,
    'Z',
  ].join(' ')
}
