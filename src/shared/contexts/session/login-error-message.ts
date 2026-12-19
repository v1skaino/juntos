import { GENERIC_LOGIN_MESSAGE, LoginError } from '@/shared/service/auth/login-error'
import { MissingScopeError } from './types'

// Texto mostrado na tela quando o login falha. Só passam as mensagens que o
// próprio app escreveu (em português); qualquer outra (ex.: texto do Google em
// inglês) vira a mensagem genérica.
export function loginErrorMessage(err: unknown): string {
  if (err instanceof MissingScopeError || err instanceof LoginError) {
    return err.message
  }

  return GENERIC_LOGIN_MESSAGE
}
