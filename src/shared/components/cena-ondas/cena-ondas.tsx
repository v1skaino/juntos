import { useContext, useEffect, useState, type CSSProperties } from 'react'
import { CenaContext, type CenaContextValue } from '@/shared/contexts/cena/context'
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion'
import { ALTURA_CENA, CAMADAS, desenharOnda, LARGURA_CENA, POSES } from './poses'

// Cena de ondas atrás de todas as telas. Cada página roteada DEVE declarar a
// sua pose com `useCena(pose)`; sem nenhuma pose declarada a cena não aparece.
// A cena é `fixed` (o fundo não rola): páginas compridas rolam o conteúdo por
// cima dela. A composição 340 × 740 do protótipo aparece sempre inteira
// (`meet`); as sobras da tela são cobertas pela Onda 1 de cima e pelas ondas,
// que continuam para os lados e para baixo.

// Troca de pose: 1 s, curva suave, camadas escalonadas. Subindo, a mais clara
// (fundo) sai primeiro; descendo, a mais escura (Onda 2) sai primeiro.
const TROCA_DURACAO = '1s'
const TROCA_CURVA = 'cubic-bezier(.65,0,.25,1)'
const ESCALONAMENTO_SOBE_MS = 80
const ESCALONAMENTO_DESCE_MS = 60

// Troca de tema (Ajustes → Aparência): as camadas leem as variáveis do tema
// ativo e passam para as cores novas suavemente.
const TROCA_DE_TEMA = 'fill .6s ease'

// Abertura do login: as camadas sobem da base uma atrás da outra. A última
// termina em 0,5 + 1,1 = 1,6 s; a abertura é encerrada logo depois.
const ABERTURA_ATRASOS = ['0.05s', '0.2s', '0.35s', '0.5s']
const ABERTURA_FIM_MS = 1700
// A deriva começa depois que a abertura termina.
const DERIVA_ATRASO_APOS_ABERTURA = '1.6s'

// Onda 1 cobrindo muito além da composição: a sobra de cima (e dos lados)
// em qualquer proporção de tela fica na cor do topo.
const FUNDO_X = -10 * LARGURA_CENA
const FUNDO_Y = -1500
const FUNDO_LARGURA = 11 * LARGURA_CENA - FUNDO_X
const FUNDO_ALTURA = 3000

function atrasoTroca(indice: number, sentido: 'sobe' | 'desce'): string {
  const ordem = sentido === 'sobe' ? CAMADAS.length - 1 - indice : indice
  const passo = sentido === 'sobe' ? ESCALONAMENTO_SOBE_MS : ESCALONAMENTO_DESCE_MS

  return `${ordem * passo}ms`
}

type OndasProps = Omit<CenaContextValue, 'pose' | 'setPose'> & {
  pose: NonNullable<CenaContextValue['pose']>
}

function Ondas({ pose, abertura, sentido, encerrarAbertura }: OndasProps) {
  const reduzirMovimento = useReducedMotion()
  // Fixo durante toda a vida da cena: mudar o atraso da deriva depois faria a
  // onda dar um salto.
  const [derivaAtrasada] = useState(abertura)
  const deslocamentos = POSES[pose]
  const animar = !reduzirMovimento

  useEffect(() => {
    if (!abertura) {
      return
    }

    const timer = window.setTimeout(encerrarAbertura, ABERTURA_FIM_MS)

    return () => window.clearTimeout(timer)
  }, [abertura, encerrarAbertura])

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${LARGURA_CENA} ${ALTURA_CENA}`}
      preserveAspectRatio="xMidYMid meet"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    >
      <rect
        x={FUNDO_X}
        y={FUNDO_Y}
        width={FUNDO_LARGURA}
        height={FUNDO_ALTURA}
        style={{ fill: 'var(--color-onda-1)', ...(animar && { transition: TROCA_DE_TEMA }) }}
      />
      {CAMADAS.map((camada, indice) => {
        const estiloCamada: CSSProperties = {
          transform: `translateY(${deslocamentos[indice]}px)`,
          ...(animar && {
            transitionProperty: 'transform',
            transitionDuration: TROCA_DURACAO,
            transitionTimingFunction: TROCA_CURVA,
            transitionDelay: atrasoTroca(indice, sentido),
          }),
        }

        const estiloAbertura: CSSProperties =
          animar && abertura
            ? {
                animationName: 'ondas-sobe',
                animationDuration: '1.1s',
                animationTimingFunction: 'cubic-bezier(.2,.8,.2,1)',
                animationDelay: ABERTURA_ATRASOS[indice],
                animationFillMode: 'both',
              }
            : {}

        const estiloOnda: CSSProperties = animar
          ? {
              fill: camada.cor,
              transition: TROCA_DE_TEMA,
              animationName: camada.inversa ? 'ondas-deriva-inversa' : 'ondas-deriva',
              animationDuration: `${camada.deriva}s`,
              animationTimingFunction: 'linear',
              animationIterationCount: 'infinite',
              ...(derivaAtrasada && { animationDelay: DERIVA_ATRASO_APOS_ABERTURA }),
            }
          : { fill: camada.cor }

        return (
          <g key={camada.cor} data-camada={indice} style={estiloCamada}>
            {/* grupo separado: a abertura não pode prender o `transform` da pose */}
            <g data-abertura style={estiloAbertura}>
              <path d={desenharOnda(camada.base, camada.amplitude)} style={estiloOnda} />
            </g>
          </g>
        )
      })}
    </svg>
  )
}

export function CenaOndas() {
  const cena = useContext(CenaContext)

  if (!cena?.pose) {
    return null
  }

  return (
    <Ondas
      pose={cena.pose}
      abertura={cena.abertura}
      sentido={cena.sentido}
      encerrarAbertura={cena.encerrarAbertura}
    />
  )
}
