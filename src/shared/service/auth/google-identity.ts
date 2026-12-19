import { environment } from '@/shared/config/environment/environment'
import { LoginError } from './login-error'
import type { LoginErrorCode } from './login-error'
import {
  DRIVE_FILE_SCOPE,
  buildAuthorizationUrl,
  parseRedirectHash,
  resolveReturnUrl,
  toReturnPath,
} from './oauth-redirect'
import type { RedirectResult } from './oauth-redirect'
import type { StoredToken } from './resolve-stored-token'

export { DRIVE_FILE_SCOPE }

const GSI_SCRIPT_URL = 'https://accounts.google.com/gsi/client'
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke'
// `sessionStorage`: o valor só precisa sobreviver à ida e volta ao Google
// nesta mesma aba.
const STATE_STORAGE_KEY = 'junto:oauth-state'
// Tela em que a pessoa estava, para voltar a ela depois do login.
const RETURN_STORAGE_KEY = 'junto:oauth-return'

type TokenResponse = {
  access_token?: string
  expires_in?: number
  scope?: string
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
          revoke(accessToken: string, done?: () => void): void
        }
      }
    }
  }
}

type PendingRequest = {
  resolve(token: StoredToken): void
  reject(error: Error): void
  hint?: string
}

let scriptLoadPromise: Promise<void> | null = null
let tokenClient: TokenClient | null = null
let pending: PendingRequest | null = null

type PendingRedirect = {
  reject(error: Error): void
  // A página já ficou escondida depois de sair para o Google: voltar a ficar
  // visível quer dizer que a pessoa voltou sem terminar o login.
  wentHidden: boolean
}

let pendingRedirect: PendingRedirect | null = null
let returnListenersAttached = false

// Carrega o script do Google Identity Services uma única vez.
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
      reject(new Error('Falha ao carregar o script do Google Identity Services'))
    }
    document.head.appendChild(script)
  })

  return scriptLoadPromise
}

function fail(code: LoginErrorCode, original: unknown): void {
  console.warn('Login com o Google falhou', original)
  const request = pending
  pending = null
  request?.reject(new LoginError(code, { cause: original }))
}

function handleTokenResponse(response: TokenResponse): void {
  if (response.error || !response.access_token || !response.expires_in || !response.scope) {
    // Só o código e a descrição do erro: o token nunca vai para o log.
    const details = {
      error: response.error ?? 'resposta_incompleta',
      error_description: response.error_description,
    }
    fail(response.error === 'access_denied' ? 'access_denied' : 'unknown', details)
    return
  }

  const request = pending
  pending = null
  request?.resolve({
    accessToken: response.access_token,
    expiresAt: Date.now() + response.expires_in * 1000,
    scope: response.scope,
  })
}

function handleTokenError(error: TokenClientError): void {
  if (error.type === 'popup_failed_to_open') {
    // O navegador bloqueou o popup: segue pelo redirecionamento. A promessa
    // pendente passa a esperar a volta do Google (ou a pessoa voltar sem
    // terminar).
    console.warn('Popup do Google não abriu; indo pelo redirecionamento', error)
    try {
      startRedirectLogin(pending?.hint)
    } catch (err) {
      fail('unknown', err)
      return
    }
    const request = pending
    pending = null
    if (request) {
      waitForRedirectReturn(request.reject)
    }
    return
  }

  fail(error.type === 'popup_closed' ? 'popup_closed' : 'unknown', error)
}

// Cria o token client assim que o script existe. Não abre janela nenhuma: só
// deixa tudo pronto para o toque em "Entrar" chamar o popup na hora.
function ensureTokenClient(): TokenClient | null {
  if (tokenClient) {
    return tokenClient
  }

  const oauth2 = window.google?.accounts?.oauth2
  if (!oauth2) {
    return null
  }

  tokenClient = oauth2.initTokenClient({
    client_id: environment.googleClientId,
    scope: DRIVE_FILE_SCOPE,
    callback: handleTokenResponse,
    error_callback: handleTokenError,
  })

  return tokenClient
}

// Chamado no início do app: carrega o script e cria o token client antes de
// qualquer toque. No iPhone o popup só pode abrir dentro do próprio toque, sem
// nenhum `await` no meio, então nada pode ser carregado na hora do clique.
export function preloadGoogleIdentity(): void {
  loadGoogleIdentityScript()
    .then(() => {
      ensureTokenClient()
    })
    .catch((err: unknown) => {
      console.warn('Script do login do Google não carregou', err)
    })
}

function createState(): string {
  const bytes = new Uint8Array(16)
  window.crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function redirectUri(): string {
  return `${window.location.origin}${environment.baseUrl}`
}

// Sai do app para a página de login do Google (fluxo por redirecionamento).
export function startRedirectLogin(hint?: string): void {
  const state = createState()

  const { pathname, search } = window.location

  try {
    window.sessionStorage.setItem(STATE_STORAGE_KEY, state)
    window.sessionStorage.setItem(
      RETURN_STORAGE_KEY,
      toReturnPath(pathname, search, environment.baseUrl),
    )
  } catch (err) {
    // Sem `sessionStorage` a volta vai ser rejeitada (state não confere),
    // mas pelo menos aparece a mensagem de erro em vez de travar.
    console.warn('Não foi possível guardar o state do login', err)
  }

  window.location.assign(
    buildAuthorizationUrl({
      clientId: environment.googleClientId,
      redirectUri: redirectUri(),
      state,
      loginHint: hint,
    }),
  )
}

// App instalado na tela inicial (PWA). No iPhone o popup do Google não
// funciona direito nesse modo, então ele vai sempre pelo redirecionamento.
function isStandaloneDisplay(): boolean {
  const navigatorStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone
  if (navigatorStandalone === true) {
    return true
  }

  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(display-mode: standalone)').matches
    : false
}

// A pessoa voltou para o app sem terminar o login no Google (ex.: tocou em
// voltar e o navegador restaurou a página do cache): libera o botão.
function cancelPendingRedirect(): void {
  const request = pendingRedirect
  pendingRedirect = null
  if (request) {
    console.warn('Voltou do Google sem terminar o login')
    request.reject(new LoginError('popup_closed'))
  }
}

function attachReturnListeners(): void {
  if (returnListenersAttached) {
    return
  }
  returnListenersAttached = true

  window.addEventListener('pageshow', (event) => {
    if ((event as PageTransitionEvent).persisted) {
      cancelPendingRedirect()
    }
  })

  // Reserva para quando o `pageshow` não vem: a página escondeu (saiu para o
  // Google) e depois voltou a ficar visível sem ter sido recarregada.
  document.addEventListener('visibilitychange', () => {
    if (!pendingRedirect) {
      return
    }

    if (document.visibilityState === 'hidden') {
      pendingRedirect.wentHidden = true
    } else if (pendingRedirect.wentHidden) {
      cancelPendingRedirect()
    }
  })
}

// Guarda a promessa que espera a volta do Google. Se a página for embora de
// verdade, ela some junto; se a pessoa voltar sem terminar, é rejeitada.
function waitForRedirectReturn(reject: (error: Error) => void): void {
  pendingRedirect?.reject(new LoginError('popup_closed'))
  pendingRedirect = { reject, wentHidden: false }
  attachReturnListeners()
}

// Sai para o Google. Se nem isso der certo, falha com a mensagem genérica
// para o botão não ficar preso em "Entrando…". Se der certo, a promessa só
// termina se a pessoa voltar sem concluir o login (ver `cancelPendingRedirect`);
// no caso normal a página sai do app e volta com o token no hash.
function redirectToGoogle(hint?: string): Promise<StoredToken> {
  try {
    startRedirectLogin(hint)
  } catch (err) {
    console.warn('Não foi possível ir para o login do Google', err)
    return Promise.reject(new LoginError('unknown', { cause: err }))
  }

  return new Promise<StoredToken>((_resolve, reject) => {
    waitForRedirectReturn(reject)
  })
}

// Pede o token. No app instalado vai direto para o redirecionamento. Numa aba
// do navegador, com o token client pronto, abre o popup na mesma hora (de
// forma síncrona, dentro do toque); sem ele (script ainda não carregou), vai
// para o redirecionamento. No caso do redirecionamento a promessa
// nunca termina: a página sai do app e volta com o token no hash.
export function requestAccessToken(opts: { hint?: string }): Promise<StoredToken> {
  if (isStandaloneDisplay()) {
    return redirectToGoogle(opts.hint)
  }

  const client = ensureTokenClient()

  if (!client) {
    return redirectToGoogle(opts.hint)
  }

  return new Promise<StoredToken>((resolve, reject) => {
    // Um pedido anterior que o Google nunca respondeu não pode ficar preso.
    pending?.reject(new LoginError('popup_closed'))
    pending = { resolve, reject, hint: opts.hint }
    client.requestAccessToken({ prompt: '', login_hint: opts.hint })
  })
}

function takeSessionItem(key: string): string | null {
  try {
    const value = window.sessionStorage.getItem(key)
    window.sessionStorage.removeItem(key)
    return value
  } catch {
    return null
  }
}

// Lê a resposta do login por redirecionamento que está no hash da URL (se
// houver), confere o state e tira o hash da URL sem recarregar a página. Com
// token, a URL já volta para a tela em que a pessoa estava: isso roda antes do
// router montar (enquanto a sessão carrega ele só mostra o loader); se o login
// não terminar, as rotas públicas mandam de volta para o login.
export function readRedirectFromLocation(): RedirectResult {
  const { hash, pathname, search } = window.location
  const peek = parseRedirectHash(hash, null, 0)

  if (peek.kind === 'none') {
    return { kind: 'none' }
  }

  const result = parseRedirectHash(hash, takeSessionItem(STATE_STORAGE_KEY), Date.now())
  const returnUrl = resolveReturnUrl(takeSessionItem(RETURN_STORAGE_KEY), environment.baseUrl)
  const nextUrl = result.kind === 'token' && returnUrl ? returnUrl : `${pathname}${search}`
  window.history.replaceState(null, '', nextUrl)

  if (result.kind === 'error') {
    console.warn('Login por redirecionamento falhou', result.detail)
  }

  return result
}

let redirectResult: RedirectResult | null = null

// Mesmo resultado em todas as chamadas da mesma carga da página: o hash só é
// lido (e apagado) uma vez.
export function takeRedirectResult(): RedirectResult {
  redirectResult ??= readRedirectFromLocation()
  return redirectResult
}

// Confere pelo próprio token (não pelo script do Google, que pode ainda não
// ter carregado quando o token vem do redirecionamento).
export function hasGrantedDriveFileScope(token: StoredToken): boolean {
  return token.scope.split(' ').includes(DRIVE_FILE_SCOPE)
}

export async function revokeAccessToken(accessToken: string): Promise<void> {
  const oauth2 = window.google?.accounts?.oauth2
  if (oauth2) {
    await new Promise<void>((resolve) => oauth2.revoke(accessToken, () => resolve()))
    return
  }

  const response = await fetch(REVOKE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token: accessToken }).toString(),
  })

  // Quem chama trata a falha como best-effort (só registra o aviso).
  if (!response.ok) {
    throw new Error(`Falha ao revogar o token (status ${response.status})`)
  }
}
