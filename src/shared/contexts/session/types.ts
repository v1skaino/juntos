// `enum` de verdade gera código que não é só tipo (proibido por
// `erasableSyntaxOnly` no tsconfig); este objeto `as const` + tipo derivado
// dá o mesmo uso (`SessionStatus.Loading`, comparação por valor) sem violar
// a regra.
export const SessionStatus = {
  Loading: 'loading',
  SignedOut: 'signed-out',
  SignedIn: 'signed-in',
  Expired: 'expired',
} as const

export type SessionStatus = (typeof SessionStatus)[keyof typeof SessionStatus]

export type SessionUser = {
  email: string
  name: string
  picture?: string
}

// Mensagem fixa: é a única exibida quando falta o escopo `drive.file`, então
// já nasce dentro do erro em vez de duplicada no chamador.
const MISSING_SCOPE_MESSAGE =
  'O Junto$ precisa de acesso aos arquivos que ele cria no seu Drive para guardar suas contas. Marque essa permissão e tente de novo.'

export class MissingScopeError extends Error {
  constructor() {
    super(MISSING_SCOPE_MESSAGE)
    this.name = 'MissingScopeError'
  }
}

export type SessionContextValue = {
  status: SessionStatus
  user: SessionUser | null
  signIn(): Promise<void>
  reconnect(): Promise<void>
  signOut(): Promise<void>
  getAccessToken(): string | null
  // Erro do login por redirecionamento (voltou do Google com erro, ou o
  // token que voltou não serviu). A tela de login mostra ao abrir.
  redirectError: Error | null
}
