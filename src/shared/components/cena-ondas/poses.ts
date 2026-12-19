// Valores tirados dos protótipos aprovados (`docs/prototipos/*.html`), no
// sistema de coordenadas do protótipo (340 × 740).

export type Pose = 'login' | 'acesso' | 'topo' | 'ajustes'

// Deslocamento Y (px) de cada camada, na ordem Onda 2, Onda 3, Onda 4, Fundo.
export const POSES: Record<Pose, [number, number, number, number]> = {
  login: [0, 0, 0, 0],
  acesso: [-50, -90, -130, -170],
  topo: [-195, -280, -360, -420],
  ajustes: [-160, -245, -312, -355],
}

export type Camada = {
  // variável CSS do tema ativo (nunca hex fixo): trocar de tema recolore a cena
  cor: string
  // linha-base da onda (y) e altura do ponto de controle da curva
  base: number
  amplitude: number
  // duração (s) de um ciclo da deriva horizontal e o sentido dela
  deriva: number
  inversa: boolean
}

export const CAMADAS: Camada[] = [
  { cor: 'var(--color-onda-2)', base: 300, amplitude: 26, deriva: 16, inversa: false },
  { cor: 'var(--color-onda-3)', base: 420, amplitude: 22, deriva: 20, inversa: true },
  { cor: 'var(--color-onda-4)', base: 530, amplitude: 18, deriva: 22, inversa: false },
  { cor: 'var(--color-fundo)', base: 620, amplitude: 14, deriva: 24, inversa: true },
]

export const LARGURA_CENA = 340
export const ALTURA_CENA = 740
// Preenche bem abaixo da tela para a camada continuar cobrindo a base mesmo
// quando sobe até a pose mais alta (e a sobra de baixo em telas compridas).
const FIM_PREENCHIMENTO = 1500
// A onda continua por vários períodos dos dois lados: em tela larga a cena é
// enquadrada inteira (`meet`) e as laterais mostram as ondas seguindo.
const INICIO_ONDA = -5 * LARGURA_CENA
const FIM_ONDA = 6 * LARGURA_CENA

// Onda periódica (período 340): a deriva desliza a camada 340 para o lado e o
// desenho emenda sem corte.
export function desenharOnda(base: number, amplitude: number): string {
  const meio = LARGURA_CENA / 2
  const quarto = LARGURA_CENA / 4
  const segmentos = [
    `M${INICIO_ONDA} ${base}`,
    `Q${INICIO_ONDA + quarto} ${base - amplitude} ${INICIO_ONDA + meio} ${base}`,
  ]

  for (let x = INICIO_ONDA + 2 * meio; x <= FIM_ONDA; x += meio) {
    segmentos.push(`T${x} ${base}`)
  }

  segmentos.push(`L${FIM_ONDA} ${FIM_PREENCHIMENTO}`, `L${INICIO_ONDA} ${FIM_PREENCHIMENTO}`, 'Z')

  return segmentos.join(' ')
}
