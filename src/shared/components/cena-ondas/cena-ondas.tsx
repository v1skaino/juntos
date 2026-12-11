import { useContext, type CSSProperties } from 'react'
import { BRAND_COLORS } from '@/shared/config/brand/colors'
import { CenaContext } from '@/shared/contexts/cena/context'
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion'
import { ALTURA_CENA, CAMADAS, desenharOnda, LARGURA_CENA, POSES } from './poses'

// Troca de pose: 1 s, curva suave, camadas escalonadas. Subindo, a mais clara
// (fundo) sai primeiro; descendo, a mais escura (Coral 2) sai primeiro.
const TROCA_DURACAO = '1s'
const TROCA_CURVA = 'cubic-bezier(.65,0,.25,1)'
const ESCALONAMENTO_SOBE_MS = 80
const ESCALONAMENTO_DESCE_MS = 60

// Abertura do login: as camadas sobem da base uma atrás da outra.
const ABERTURA_ATRASOS = ['0.05s', '0.2s', '0.35s', '0.5s']
// A deriva começa depois que a abertura termina.
const DERIVA_ATRASO_APOS_ABERTURA = '1.6s'

function atrasoTroca(indice: number, sentido: 'sobe' | 'desce'): string {
  const ordem = sentido === 'sobe' ? CAMADAS.length - 1 - indice : indice
  const passo = sentido === 'sobe' ? ESCALONAMENTO_SOBE_MS : ESCALONAMENTO_DESCE_MS

  return `${ordem * passo}ms`
}

// Cena de ondas atrás de todas as telas. Cada página declara a pose com
// `useCena`; aqui as camadas se deslocam para ela e deslizam na horizontal sem
// parar. Com "reduzir movimento", tudo fica parado direto na pose.
export function CenaOndas() {
  const cena = useContext(CenaContext)
  const reduzirMovimento = useReducedMotion()

  if (!cena?.pose) {
    return null
  }

  const { pose, abertura, sentido } = cena
  const deslocamentos = POSES[pose]
  const animar = !reduzirMovimento

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${LARGURA_CENA} ${ALTURA_CENA}`}
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    >
      <rect width={LARGURA_CENA} height={ALTURA_CENA} fill={BRAND_COLORS.coral1} />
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
              animationName: camada.inversa ? 'ondas-deriva-inversa' : 'ondas-deriva',
              animationDuration: `${camada.deriva}s`,
              animationTimingFunction: 'linear',
              animationIterationCount: 'infinite',
              ...(abertura && { animationDelay: DERIVA_ATRASO_APOS_ABERTURA }),
            }
          : {}

        return (
          <g key={camada.cor} data-camada={indice} style={estiloCamada}>
            {/* grupo separado: a abertura não pode prender o `transform` da pose */}
            <g data-abertura style={estiloAbertura}>
              <path
                d={desenharOnda(camada.base, camada.amplitude)}
                fill={camada.cor}
                style={estiloOnda}
              />
            </g>
          </g>
        )
      })}
    </svg>
  )
}
