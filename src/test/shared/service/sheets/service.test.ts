import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { configureGoogleApi } from '@/shared/service/instance'
import { sheetsService } from '@/shared/service/sheets/service'

function makeResponse(body: unknown, status = 200): Response {
  return {
    status,
    ok: status < 400,
    json: () => Promise.resolve(body),
  } as Response
}

describe('sheetsService', () => {
  beforeEach(() => {
    configureGoogleApi({ getAccessToken: () => 'tok', onUnauthorized: () => undefined })
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renameFirstSheet renomeia a aba de id 0 com o título informado', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse({}))

    await sheetsService.renameFirstSheet('1', 'teste')

    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('https://sheets.googleapis.com/v4/spreadsheets/1:batchUpdate')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual({
      requests: [
        {
          updateSheetProperties: {
            properties: { sheetId: 0, title: 'teste' },
            fields: 'title',
          },
        },
      ],
    })
  })

  it('appendRow adiciona a linha na faixa teste!A:C', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse({}))

    await sheetsService.appendRow('1', ['a', 'b', 'c'])

    const [url, init] = vi.mocked(fetch).mock.calls[0]
    const [base, query] = (url as string).split('?')
    const searchParams = new URLSearchParams(query)

    expect(base).toBe('https://sheets.googleapis.com/v4/spreadsheets/1/values/teste!A%3AC:append')
    expect(searchParams.get('valueInputOption')).toBe('USER_ENTERED')
    expect(searchParams.get('insertDataOption')).toBe('INSERT_ROWS')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(init?.body as string)).toEqual({ values: [['a', 'b', 'c']] })
  })

  it('readRows devolve as linhas lidas', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse({ values: [['a', 'b']] }))

    const result = await sheetsService.readRows('1')

    const [url] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('https://sheets.googleapis.com/v4/spreadsheets/1/values/teste!A%3AC')
    expect(result).toEqual([['a', 'b']])
  })

  it('readRows devolve lista vazia quando a resposta não tem values', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse({}))

    const result = await sheetsService.readRows('1')

    expect(result).toEqual([])
  })
})
