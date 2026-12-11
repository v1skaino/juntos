import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GoogleApiError } from '@/shared/service/google-api-error'
import { configureGoogleApi, googleFetch } from '@/shared/service/instance'

function makeResponse(options: {
  status: number
  ok: boolean
  json?: () => Promise<unknown>
}): Response {
  return {
    status: options.status,
    ok: options.ok,
    json: options.json ?? (() => Promise.reject(new Error('corpo não é JSON'))),
  } as Response
}

describe('googleFetch', () => {
  const onUnauthorized = vi.fn()
  const getAccessToken = vi.fn<() => string | null>()

  beforeEach(() => {
    onUnauthorized.mockReset()
    getAccessToken.mockReset()
    getAccessToken.mockReturnValue('tok')
    configureGoogleApi({ getAccessToken, onUnauthorized })
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('envia o token do usuário no cabeçalho Authorization', async () => {
    vi.mocked(fetch).mockResolvedValue(
      makeResponse({ status: 200, ok: true, json: () => Promise.resolve({ ok: true }) }),
    )

    await googleFetch('https://example.com/a', 'erro')

    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = init?.headers as Record<string, string>
    expect(headers.Authorization).toBe('Bearer tok')
  })

  it('serializa o body em JSON e monta a query string', async () => {
    vi.mocked(fetch).mockResolvedValue(
      makeResponse({ status: 200, ok: true, json: () => Promise.resolve({ ok: true }) }),
    )

    await googleFetch('https://example.com/a', 'erro', {
      method: 'POST',
      body: { nome: 'x' },
      query: { foo: 'bar' },
    })

    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('https://example.com/a?foo=bar')
    expect(init?.method).toBe('POST')
    expect(init?.body).toBe(JSON.stringify({ nome: 'x' }))
  })

  it('devolve undefined quando a resposta é 204', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse({ status: 204, ok: true }))

    const result = await googleFetch('https://example.com/a', 'erro')

    expect(result).toBeUndefined()
  })

  it('em 401 chama onUnauthorized e lança GoogleApiError com statusCode 401', async () => {
    vi.mocked(fetch).mockResolvedValue(
      makeResponse({ status: 401, ok: false, json: () => Promise.resolve({}) }),
    )

    await expect(googleFetch('https://example.com/a', 'erro')).rejects.toMatchObject({
      statusCode: 401,
    })
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('em 401 usa a mensagem do Google quando o corpo tem error.message', async () => {
    vi.mocked(fetch).mockResolvedValue(
      makeResponse({
        status: 401,
        ok: false,
        json: () =>
          Promise.resolve({
            error: {
              code: 401,
              message: 'Request had invalid authentication credentials',
              status: 'UNAUTHENTICATED',
            },
          }),
      }),
    )

    await expect(googleFetch('https://example.com/a', 'erro')).rejects.toMatchObject({
      message: 'Request had invalid authentication credentials',
      code: 'UNAUTHENTICATED',
      statusCode: 401,
    })
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('usa a mensagem do Google quando o corpo tem error.message', async () => {
    vi.mocked(fetch).mockResolvedValue(
      makeResponse({
        status: 403,
        ok: false,
        json: () =>
          Promise.resolve({ error: { code: 403, message: 'x', status: 'PERMISSION_DENIED' } }),
      }),
    )

    await expect(googleFetch('https://example.com/a', 'erro')).rejects.toMatchObject({
      message: 'x',
      code: 'PERMISSION_DENIED',
      statusCode: 403,
    })
  })

  it('usa a mensagem de fallback quando o corpo não é JSON', async () => {
    vi.mocked(fetch).mockResolvedValue(
      makeResponse({
        status: 500,
        ok: false,
        json: () => Promise.reject(new Error('corpo inválido')),
      }),
    )

    await expect(
      googleFetch('https://example.com/a', 'mensagem de fallback'),
    ).rejects.toMatchObject({
      message: 'mensagem de fallback',
    })
  })

  it("lança GoogleApiError com code 'NETWORK' e a mensagem de fallback quando o fetch rejeita", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error('offline'))

    await expect(
      googleFetch('https://example.com/a', 'mensagem de fallback'),
    ).rejects.toMatchObject({
      code: 'NETWORK',
      message: 'mensagem de fallback',
    })
  })

  it("lança GoogleApiError com code 'NO_TOKEN' sem chamar fetch quando não há token", async () => {
    getAccessToken.mockReturnValue(null)

    await expect(
      googleFetch('https://example.com/a', 'mensagem de fallback'),
    ).rejects.toMatchObject({
      code: 'NO_TOKEN',
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('lança instâncias de GoogleApiError', async () => {
    vi.mocked(fetch).mockResolvedValue(
      makeResponse({
        status: 403,
        ok: false,
        json: () =>
          Promise.resolve({ error: { code: 403, message: 'x', status: 'PERMISSION_DENIED' } }),
      }),
    )

    await expect(googleFetch('https://example.com/a', 'erro')).rejects.toBeInstanceOf(
      GoogleApiError,
    )
  })
})
