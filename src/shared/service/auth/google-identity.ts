import { environment } from '@/shared/config/environment/environment'
import type { StoredToken } from './resolve-stored-token'

// Escopos pedidos ao Google no login. Nunca inclui `spreadsheets` ou `drive`
// (só o escopo restrito `drive.file`).
export const REQUIRED_SCOPES = 'https://www.googleapis.com/auth/drive.file openid email profile'

const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
const GSI_SCRIPT_URL = 'https://accounts.google.com/gsi/client'

type TokenResponse = {
  access_token: string
  expires_in: number
  scope: string
  error?: string
  error_description?: string
}

type TokenClientError = {
  type: string
  message?: string
}

type TokenClientConfig = {
  client_id: string
  scope: string
  callback: (response: TokenResponse) => void
  error_callback?: (error: TokenClientError) => void
}

type TokenClient = {
  requestAccessToken(overridableConfig?: { prompt?: string; login_hint?: string }): void
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient(config: TokenClientConfig): TokenClient
          hasGrantedAllScopes(token: { scope?: string }, ...scopes: string[]): boolean
          revoke(accessToken: string, done?: () => void): void
        }
      }
    }
  }
}

let scriptLoadPromise: Promise<void> | null = null

// Carrega o script do Google Identity Services uma única vez, mesmo que seja
// chamado várias vezes (ex.: vários componentes pedindo login).
function loadGoogleIdentityScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve()
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise
  }

  scriptLoadPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GSI_SCRIPT_URL
    script.async = true
    script.defer = true
    script.onload = (): void => resolve()
    script.onerror = (): void => {
      scriptLoadPromise = null
      reject(new Error('Não foi possível carregar o login do Google'))
    }
    document.head.appendChild(script)
  })

  return scriptLoadPromise
}

export async function requestAccessToken(opts: { hint?: string }): Promise<StoredToken> {
  await loadGoogleIdentityScript()

  const google = window.google
  if (!google) {
    throw new Error('Login do Google indisponível')
  }

  return new Promise<StoredToken>((resolve, reject) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: environment.googleClientId,
      scope: REQUIRED_SCOPES,
      callback: (response) => {
        if (response.error) {
          reject(new Error(response.error_description ?? 'Falha ao entrar com o Google'))
          return
        }

        resolve({
          accessToken: response.access_token,
          expiresAt: Date.now() + response.expires_in * 1000,
          scope: response.scope,
        })
      },
      error_callback: (error) => {
        reject(new Error(error.message ?? 'Login com o Google foi cancelado'))
      },
    })

    client.requestAccessToken({ prompt: '', login_hint: opts.hint })
  })
}

export function hasGrantedDriveFileScope(token: StoredToken): boolean {
  if (!window.google) {
    return false
  }

  return window.google.accounts.oauth2.hasGrantedAllScopes(token, DRIVE_FILE_SCOPE)
}

export function revokeAccessToken(accessToken: string): Promise<void> {
  return new Promise((resolve) => {
    if (!window.google) {
      resolve()
      return
    }

    window.google.accounts.oauth2.revoke(accessToken, () => resolve())
  })
}
