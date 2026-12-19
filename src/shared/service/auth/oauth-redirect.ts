import type { LoginErrorCode } from './login-error'
import type { StoredToken } from './resolve-stored-token'

// Único escopo pedido ao Google. Pedir só um escopo (fora os de login) faz a
// tela de consentimento mostrar a permissão do Drive sem caixinha para
// desmarcar. Nunca inclui `spreadsheets` nem `drive` completo.
export const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file'

const AUTHORIZATION_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth'

export type AuthorizationUrlParams = {
  clientId: string
  // Precisa ser exatamente uma das "URIs de redirecionamento autorizados" do
  // cliente OAuth no Google Cloud.
  redirectUri: string
  state: string
  loginHint?: string
}

// URL do login por redirecionamento (fluxo implícito do OAuth 2.0): usada
// quando o popup não abre (ex.: app instalado no iPhone). O Google volta para
// `redirectUri` com o token no hash.
export function buildAuthorizationUrl(params: AuthorizationUrlParams): string {
  const query = new URLSearchParams({
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    response_type: 'token',
    scope: DRIVE_FILE_SCOPE,
    include_granted_scopes: 'true',
    state: params.state,
  })

  if (params.loginHint) {
    query.set('login_hint', params.loginHint)
  }

  return `${AUTHORIZATION_ENDPOINT}?${query.toString()}`
}

export type RedirectResult =
  | { kind: 'none' }
  | { kind: 'token'; token: StoredToken }
  | { kind: 'error'; code: LoginErrorCode; detail: string }

// Lê o hash com que o Google volta para o app. `expectedState` é o valor
// guardado antes de sair para o Google: sem ele, ou diferente, a resposta é
// rejeitada (pode não ter sido o app que pediu esse login).
export function parseRedirectHash(
  hash: string,
  expectedState: string | null,
  now: number,
): RedirectResult {
  const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash)

  if (!params.has('access_token') && !params.has('error')) {
    return { kind: 'none' }
  }

  const state = params.get('state')
  if (!expectedState || state !== expectedState) {
    return { kind: 'error', code: 'unknown', detail: 'state_mismatch' }
  }

  const error = params.get('error')
  if (error) {
    return {
      kind: 'error',
      code: error === 'access_denied' ? 'access_denied' : 'unknown',
      detail: error,
    }
  }

  const accessToken = params.get('access_token')
  const expiresIn = Number(params.get('expires_in'))
  const scope = params.get('scope')

  if (!accessToken || !scope || !Number.isFinite(expiresIn) || expiresIn <= 0) {
    return { kind: 'error', code: 'unknown', detail: 'missing_fields' }
  }

  return {
    kind: 'token',
    token: { accessToken, expiresAt: now + expiresIn * 1000, scope },
  }
}

// Tela atual, relativa ao `base` do app (ex.: `/juntos/ajustes?aba=1` vira
// `/ajustes?aba=1`), para voltar a ela depois do login por redirecionamento.
export function toReturnPath(pathname: string, search: string, baseUrl: string): string {
  const baseWithoutSlash = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl

  if (pathname === baseWithoutSlash) {
    return `/${search}`
  }

  if (!pathname.startsWith(baseUrl)) {
    return '/'
  }

  return `/${pathname.slice(baseUrl.length)}${search}`
}

// Caracteres de controle (U+0000 a U+001F) nunca fazem parte de um caminho
// válido do app.
function hasControlCharacter(value: string): boolean {
  return Array.from(value).some((char) => char.charCodeAt(0) < 0x20)
}

// Endereço completo (dentro do app) para o caminho de volta guardado. Só
// aceita caminho relativo do próprio app (`/algo`); qualquer outra coisa
// (`//outro-site`, `https://...`, `javascript:`) é ignorada.
export function resolveReturnUrl(raw: string | null, baseUrl: string): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) {
    return null
  }

  if (hasControlCharacter(raw)) {
    return null
  }

  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  return `${base}${raw.slice(1)}`
}
