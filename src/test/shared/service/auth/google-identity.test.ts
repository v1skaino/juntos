import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// No build, `baseUrl` vem do `base` do Vite (`/juntos/`).
vi.mock('@/shared/config/environment/environment', () => ({
  environment: { googleClientId: 'cliente-teste', baseUrl: '/juntos/' },
}))

const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
const STATE_KEY = 'junto:oauth-state'

type Config = {
  client_id: string
  scope: string
  callback: (response: Record<string, unknown>) => void
  error_callback?: (error: { type: string; message?: string }) => void
}

let lastConfig: Config | null = null
const requestAccessTokenSpy = vi.fn()
const assign = vi.fn()
const originalLocation = window.location

function installGoogle(): void {
  window.google = {
    accounts: {
      oauth2: {
        initTokenClient: (config: Config) => {
          lastConfig = config
          return { requestAccessToken: requestAccessTokenSpy }
        },
        revoke: (_token: string, done?: () => void) => done?.(),
      },
    },
  } as unknown as Window['google']
}

async function loadModule() {
  vi.resetModules()
  return import('@/shared/service/auth/google-identity')
}

describe('google-identity', () => {
  beforeEach(() => {
    lastConfig = null
    requestAccessTokenSpy.mockReset()
    assign.mockReset()
    window.sessionStorage.clear()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        origin: 'https://v1skaino.github.io',
        pathname: '/juntos/',
        search: '',
        hash: '',
        assign,
      },
    })
  })

  afterEach(() => {
    delete window.google
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation })
    vi.restoreAllMocks()
  })

  it('com o script já carregado, abre o popup na hora (sem esperar nada) e pede só o drive.file', async () => {
    installGoogle()
    const { requestAccessToken } = await loadModule()

    void requestAccessToken({})

    expect(requestAccessTokenSpy).toHaveBeenCalledTimes(1)
    expect(lastConfig?.scope).toBe(DRIVE_FILE_SCOPE)
    expect(assign).not.toHaveBeenCalled()
  })

  it('resolve com o token quando o Google responde', async () => {
    installGoogle()
    vi.spyOn(Date, 'now').mockReturnValue(1000)
    const { requestAccessToken } = await loadModule()

    const pending = requestAccessToken({ hint: 'ana@gmail.com' })
    expect(requestAccessTokenSpy).toHaveBeenCalledWith(
      expect.objectContaining({ login_hint: 'ana@gmail.com' }),
    )
    lastConfig?.callback({ access_token: 'tok', expires_in: 10, scope: DRIVE_FILE_SCOPE })

    await expect(pending).resolves.toEqual({
      accessToken: 'tok',
      expiresAt: 11_000,
      scope: DRIVE_FILE_SCOPE,
    })
  })

  it('popup fechado vira mensagem em português', async () => {
    installGoogle()
    const { requestAccessToken } = await loadModule()

    const pending = requestAccessToken({})
    lastConfig?.error_callback?.({ type: 'popup_closed', message: 'Popup window closed' })

    await expect(pending).rejects.toMatchObject({
      code: 'popup_closed',
      message: 'O login foi fechado antes de terminar. Toque em Entrar para tentar de novo.',
    })
  })

  it('access_denied vira mensagem em português', async () => {
    installGoogle()
    const { requestAccessToken } = await loadModule()

    const pending = requestAccessToken({})
    lastConfig?.callback({ error: 'access_denied', error_description: 'The user denied' })

    await expect(pending).rejects.toMatchObject({
      code: 'access_denied',
      message: 'Você não permitiu o acesso. Toque em Entrar para tentar de novo.',
    })
  })

  it('outro erro do Google vira a mensagem genérica, nunca o texto em inglês', async () => {
    installGoogle()
    const { requestAccessToken } = await loadModule()

    const pending = requestAccessToken({})
    lastConfig?.callback({ error: 'invalid_request', error_description: 'Something broke' })

    await expect(pending).rejects.toMatchObject({
      code: 'unknown',
      message: 'Não deu para entrar com o Google. Tente de novo.',
    })
  })

  it('popup bloqueado vai para o login por redirecionamento', async () => {
    installGoogle()
    const { requestAccessToken } = await loadModule()

    void requestAccessToken({ hint: 'ana@gmail.com' })
    lastConfig?.error_callback?.({ type: 'popup_failed_to_open' })

    expect(assign).toHaveBeenCalledTimes(1)
    const url = new URL(assign.mock.calls[0]?.[0] as string)
    expect(url.searchParams.get('redirect_uri')).toBe('https://v1skaino.github.io/juntos/')
    expect(url.searchParams.get('scope')).toBe(DRIVE_FILE_SCOPE)
    expect(url.searchParams.get('login_hint')).toBe('ana@gmail.com')
    expect(url.searchParams.get('state')).toBe(window.sessionStorage.getItem(STATE_KEY))
  })

  it('sem o script carregado, vai direto para o redirecionamento sem esperar', async () => {
    const { requestAccessToken } = await loadModule()

    void requestAccessToken({})

    expect(assign).toHaveBeenCalledTimes(1)
    expect(window.sessionStorage.getItem(STATE_KEY)).toBeTruthy()
  })

  it('lê a resposta do redirecionamento, confere o state e limpa o hash', async () => {
    const replaceState = vi
      .spyOn(window.history, 'replaceState')
      .mockImplementation(() => undefined)
    vi.spyOn(Date, 'now').mockReturnValue(1000)
    window.sessionStorage.setItem(STATE_KEY, 'abc')
    window.location.hash = `#state=abc&access_token=tok&expires_in=10&scope=${DRIVE_FILE_SCOPE}`
    const { readRedirectFromLocation } = await loadModule()

    expect(readRedirectFromLocation()).toEqual({
      kind: 'token',
      token: { accessToken: 'tok', expiresAt: 11_000, scope: DRIVE_FILE_SCOPE },
    })
    expect(window.sessionStorage.getItem(STATE_KEY)).toBeNull()
    expect(replaceState).toHaveBeenCalledWith(null, '', '/juntos/')
  })

  it('erro no redirecionamento também limpa o hash', async () => {
    const replaceState = vi
      .spyOn(window.history, 'replaceState')
      .mockImplementation(() => undefined)
    window.sessionStorage.setItem(STATE_KEY, 'abc')
    window.location.hash = '#error=access_denied&state=abc'
    const { readRedirectFromLocation } = await loadModule()

    expect(readRedirectFromLocation()).toMatchObject({ kind: 'error', code: 'access_denied' })
    expect(replaceState).toHaveBeenCalledWith(null, '', '/juntos/')
  })

  it('sem resposta no hash não mexe na URL', async () => {
    const replaceState = vi
      .spyOn(window.history, 'replaceState')
      .mockImplementation(() => undefined)
    const { readRedirectFromLocation } = await loadModule()

    expect(readRedirectFromLocation()).toEqual({ kind: 'none' })
    expect(replaceState).not.toHaveBeenCalled()
  })

  it('confere o escopo do Drive pelo próprio token, sem depender do script', async () => {
    const { hasGrantedDriveFileScope } = await loadModule()

    expect(
      hasGrantedDriveFileScope({
        accessToken: 't',
        expiresAt: 1,
        scope: `email ${DRIVE_FILE_SCOPE}`,
      }),
    ).toBe(true)
    expect(hasGrantedDriveFileScope({ accessToken: 't', expiresAt: 1, scope: 'email' })).toBe(false)
  })
})
