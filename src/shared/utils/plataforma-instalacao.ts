export type Plataforma = 'instalado' | 'ios-safari' | 'ios-outro' | 'android' | 'computador'

export type AmbienteInstalacao = {
  userAgent: string
  maxTouchPoints: number
  standalone: boolean
}

// iPadOS se identifica como "Macintosh" (modo desktop do Safari), mas tem
// tela de toque — um Mac de verdade não tem `maxTouchPoints` > 1.
function isIOS({ userAgent, maxTouchPoints }: AmbienteInstalacao): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1
}

// No iOS, só o Safari instala como PWA de verdade; os outros navegadores
// (Chrome, Firefox, Edge) se identificam com esses sufixos na UA.
function isOutroNavegadorIOS(userAgent: string): boolean {
  return /CriOS|FxiOS|EdgiOS/.test(userAgent)
}

// Decide o que mostrar na linha "Instalar na tela de início" dos Ajustes a
// partir do ambiente (UA, suporte a toque e se já está rodando instalado).
export function detectarInstalacao(ambiente: AmbienteInstalacao): Plataforma {
  if (ambiente.standalone) return 'instalado'

  if (isIOS(ambiente)) {
    return isOutroNavegadorIOS(ambiente.userAgent) ? 'ios-outro' : 'ios-safari'
  }

  if (/Android/.test(ambiente.userAgent)) return 'android'

  return 'computador'
}
