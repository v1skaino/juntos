import { SessionStatus } from '@/shared/contexts/session/types'

export type RouterSwitchGate = 'loader' | 'common' | 'protected'

// Decide qual conjunto de rotas mostrar: enquanto a sessão carrega mostra o
// loader; deslogado vai para as rotas públicas (login); logado ou com sessão
// expirada vai para as rotas protegidas (o `ReconnectBanner` cuida de avisar
// quando a sessão expirou).
export function resolveRouterSwitchGate(status: SessionStatus): RouterSwitchGate {
  switch (status) {
    case SessionStatus.Loading:
      return 'loader'
    case SessionStatus.SignedOut:
      return 'common'
    case SessionStatus.SignedIn:
    case SessionStatus.Expired:
      return 'protected'
  }
}
