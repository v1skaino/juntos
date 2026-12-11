import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { POSES, type Pose } from '@/shared/components/cena-ondas/poses'
import { CenaContext, type CenaContextValue } from './context'

type EstadoCena = Pick<CenaContextValue, 'pose' | 'abertura' | 'sentido'>

const ESTADO_INICIAL: EstadoCena = { pose: null, abertura: false, sentido: 'sobe' }

function proximoEstado(atual: EstadoCena, pose: Pose): EstadoCena {
  if (atual.pose === pose) {
    return atual
  }

  if (atual.pose === null) {
    return { pose, abertura: pose === 'login', sentido: 'sobe' }
  }

  // Compara pela camada do fundo, a que mais se desloca: ficar mais negativa
  // é subir.
  const sentido = POSES[pose][3] < POSES[atual.pose][3] ? 'sobe' : 'desce'

  return { pose, abertura: atual.abertura, sentido }
}

// Guarda a pose da cena de ondas. Fica acima do gate de sessão para a cena
// sobreviver à troca login → rotas protegidas sem remontar.
function CenaProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoCena>(ESTADO_INICIAL)

  const setPose = useCallback((pose: Pose) => {
    setEstado((atual) => proximoEstado(atual, pose))
  }, [])

  const value = useMemo<CenaContextValue>(() => ({ ...estado, setPose }), [estado, setPose])

  return <CenaContext.Provider value={value}>{children}</CenaContext.Provider>
}

export { CenaProvider }
