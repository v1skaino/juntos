import { useSyncExternalStore } from 'react'
import {
  assinarInstalacao,
  obterEstadoInstalacao,
  type EstadoInstalacao,
} from '@/shared/service/pwa/instalacao-prompt'

const ESTADO_SEM_JANELA: EstadoInstalacao = { evento: null, appInstalado: false }

// Acompanha o `beforeinstallprompt` capturado (se houver) e se o app acabou
// de ser instalado, sem recarregar a página — mesmo estado de
// `instalacao-prompt`, só que reativo para o React.
export function useInstalacaoPrompt(): EstadoInstalacao {
  return useSyncExternalStore(assinarInstalacao, obterEstadoInstalacao, () => ESTADO_SEM_JANELA)
}
