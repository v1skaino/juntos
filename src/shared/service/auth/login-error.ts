// Motivos de falha do login com o Google que o app sabe explicar. Qualquer
// outra coisa vira `unknown`, com a mensagem genérica: o texto original do
// Google (em inglês) nunca chega na tela, só no console.
export type LoginErrorCode = 'popup_closed' | 'access_denied' | 'unknown'

const MESSAGES: Record<LoginErrorCode, string> = {
  popup_closed: 'O login foi fechado antes de terminar. Toque em Entrar para tentar de novo.',
  access_denied: 'Você não permitiu o acesso. Toque em Entrar para tentar de novo.',
  unknown: 'Não deu para entrar com o Google. Tente de novo.',
}

export const GENERIC_LOGIN_MESSAGE = MESSAGES.unknown

export class LoginError extends Error {
  readonly code: LoginErrorCode

  constructor(code: LoginErrorCode, options?: { cause?: unknown }) {
    super(MESSAGES[code], options)
    this.name = 'LoginError'
    this.code = code
  }
}
