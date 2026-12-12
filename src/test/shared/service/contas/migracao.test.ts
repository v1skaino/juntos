import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ABAS, CHAVES_ABAS } from '@/shared/service/contas/abas'
import { migrarParaV2 } from '@/shared/service/contas/migracao'
import { configureGoogleApi } from '@/shared/service/instance'

function makeResponse(body: unknown, status = 200): Response {
  return {
    status,
    ok: status < 400,
    json: () => Promise.resolve(body),
  } as Response
}

describe('migrarParaV2', () => {
  beforeEach(() => {
    configureGoogleApi({ getAccessToken: () => 'tok', onUnauthorized: () => undefined })
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('cria só as abas que faltam, grava cabeçalho e categorias padrão uma vez, e sobe schemaVersion para 2', async () => {
    vi.mocked(fetch)
      // 1. lista as abas existentes: só a `teste` (legada)
      .mockResolvedValueOnce(makeResponse({ sheets: [{ properties: { title: 'teste' } }] }))
      // 2. batchUpdate criando as abas que faltam
      .mockResolvedValueOnce(makeResponse({}))
      // 3. values:batchUpdate escrevendo os cabeçalhos
      .mockResolvedValueOnce(makeResponse({}))
      // 4. append das categorias padrão
      .mockResolvedValueOnce(makeResponse({}))
      // 5. PATCH no Drive subindo schemaVersion
      .mockResolvedValueOnce(makeResponse({}))

    await migrarParaV2('planilha-1', '2026-12-12T10:00:00.000Z', 'lucas@x.com')

    expect(fetch).toHaveBeenCalledTimes(5)

    const [listUrl] = vi.mocked(fetch).mock.calls[0]
    expect(listUrl as string).toContain('https://sheets.googleapis.com/v4/spreadsheets/planilha-1?')

    const [addSheetUrl, addSheetInit] = vi.mocked(fetch).mock.calls[1]
    expect(addSheetUrl as string).toBe(
      'https://sheets.googleapis.com/v4/spreadsheets/planilha-1:batchUpdate',
    )
    const addSheetBody = JSON.parse(addSheetInit?.body as string)
    expect(addSheetBody.requests).toHaveLength(CHAVES_ABAS.length)
    expect(
      addSheetBody.requests.map(
        (r: { addSheet: { properties: { title: string } } }) => r.addSheet.properties.title,
      ),
    ).toEqual(CHAVES_ABAS.map((chave) => ABAS[chave].nome))

    const [headerUrl, headerInit] = vi.mocked(fetch).mock.calls[2]
    expect(headerUrl as string).toBe(
      'https://sheets.googleapis.com/v4/spreadsheets/planilha-1/values:batchUpdate',
    )
    const headerBody = JSON.parse(headerInit?.body as string)
    expect(headerBody.valueInputOption).toBe('RAW')
    const configEntry = headerBody.data.find((d: { range: string }) => d.range === ABAS.config.nome)
    expect(configEntry.values).toEqual([ABAS.config.colunas, [0, '2026-12-12']])
    const pessoasEntry = headerBody.data.find(
      (d: { range: string }) => d.range === ABAS.pessoas.nome,
    )
    expect(pessoasEntry.values).toEqual([ABAS.pessoas.colunas])

    const [categoriasUrl, categoriasInit] = vi.mocked(fetch).mock.calls[3]
    expect(categoriasUrl as string).toContain(encodeURIComponent(ABAS.categorias.nome))
    expect(categoriasUrl as string).toContain(':append')
    const categoriasBody = JSON.parse(categoriasInit?.body as string)
    expect(categoriasBody.values).toHaveLength(15 + 7)
    categoriasBody.values.forEach((linha: unknown[]) => {
      expect(typeof linha[0]).toBe('string')
      expect((linha[0] as string).length).toBeGreaterThan(0)
      expect(linha[5]).toBe('2026-12-12T10:00:00.000Z')
      expect(linha[6]).toBe('lucas@x.com')
    })
    const nomes = categoriasBody.values.map((linha: unknown[]) => linha[1])
    expect(nomes).toContain('Moradia')
    expect(nomes).toContain('Salário')
    expect(nomes.filter((n: string) => n === 'Outros')).toHaveLength(2)

    const [driveUrl, driveInit] = vi.mocked(fetch).mock.calls[4]
    expect(driveUrl as string).toBe('https://www.googleapis.com/drive/v3/files/planilha-1')
    expect(driveInit?.method).toBe('PATCH')
    expect(JSON.parse(driveInit?.body as string)).toEqual({
      appProperties: { schemaVersion: '2' },
    })
  })

  it('idempotente: não recria abas nem categorias quando já existem, mas sobe o schemaVersion de novo', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        makeResponse({
          sheets: [
            { properties: { title: 'teste' } },
            ...CHAVES_ABAS.map((chave) => ({ properties: { title: ABAS[chave].nome } })),
          ],
        }),
      )
      .mockResolvedValueOnce(makeResponse({}))

    await migrarParaV2('planilha-1', '2026-12-12T10:00:00.000Z', 'lucas@x.com')

    expect(fetch).toHaveBeenCalledTimes(2)

    const [driveUrl, driveInit] = vi.mocked(fetch).mock.calls[1]
    expect(driveUrl as string).toBe('https://www.googleapis.com/drive/v3/files/planilha-1')
    expect(driveInit?.method).toBe('PATCH')
  })
})
