import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ABAS, CHAVES_ABAS, nomesColunas } from '@/shared/service/contas/abas'
import { migrarParaV2 } from '@/shared/service/contas/migracao'
import { rangeDe } from '@/shared/service/contas/range'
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

  it('planilha totalmente nova: cria as abas, grava cabeçalho, config e categorias, sobe schemaVersion', async () => {
    vi.mocked(fetch)
      // 1. lista as abas existentes: só a `teste` (legada)
      .mockResolvedValueOnce(makeResponse({ sheets: [{ properties: { title: 'teste' } }] }))
      // 2. batchUpdate criando as abas que faltam
      .mockResolvedValueOnce(makeResponse({}))
      // 3. batchGet lendo as 2 primeiras linhas de todas as abas (tudo vazio)
      .mockResolvedValueOnce(makeResponse({ valueRanges: CHAVES_ABAS.map(() => ({})) }))
      // 4. values:batchUpdate escrevendo os cabeçalhos
      .mockResolvedValueOnce(makeResponse({}))
      // 5. grava a linha de config
      .mockResolvedValueOnce(makeResponse({}))
      // 6. append das categorias padrão
      .mockResolvedValueOnce(makeResponse({}))
      // 7. PATCH no Drive subindo schemaVersion
      .mockResolvedValueOnce(makeResponse({}))

    await migrarParaV2('planilha-1', '2026-12-12', 'lucas@x.com')

    expect(fetch).toHaveBeenCalledTimes(7)

    const [addSheetUrl, addSheetInit] = vi.mocked(fetch).mock.calls[1]
    expect(addSheetUrl as string).toBe(
      'https://sheets.googleapis.com/v4/spreadsheets/planilha-1:batchUpdate',
    )
    const addSheetBody = JSON.parse(addSheetInit?.body as string)
    expect(
      addSheetBody.requests.map(
        (r: { addSheet: { properties: { title: string } } }) => r.addSheet.properties.title,
      ),
    ).toEqual(CHAVES_ABAS.map((chave) => ABAS[chave].nome))

    const [headerRangesUrl] = vi.mocked(fetch).mock.calls[2]
    const headerRangesRequestUrl = new URL(headerRangesUrl as string)
    expect(headerRangesRequestUrl.searchParams.getAll('ranges')).toEqual(
      CHAVES_ABAS.map((chave) => rangeDe(ABAS[chave].nome, '1:2')),
    )

    const [headerWriteUrl, headerWriteInit] = vi.mocked(fetch).mock.calls[3]
    expect(headerWriteUrl as string).toBe(
      'https://sheets.googleapis.com/v4/spreadsheets/planilha-1/values:batchUpdate',
    )
    const headerWriteBody = JSON.parse(headerWriteInit?.body as string)
    expect(headerWriteBody.valueInputOption).toBe('RAW')
    const configEntry = headerWriteBody.data.find(
      (d: { range: string }) => d.range === rangeDe(ABAS.config.nome, 'A1'),
    )
    expect(configEntry.values).toEqual([nomesColunas(ABAS.config)])
    const pessoasEntry = headerWriteBody.data.find(
      (d: { range: string }) => d.range === rangeDe(ABAS.pessoas.nome, 'A1'),
    )
    expect(pessoasEntry.values).toEqual([nomesColunas(ABAS.pessoas)])

    const [configWriteUrl, configWriteInit] = vi.mocked(fetch).mock.calls[4]
    expect(configWriteUrl as string).toContain(encodeURIComponent(rangeDe(ABAS.config.nome, 'A2')))
    expect(configWriteInit?.method).toBe('PUT')
    expect(JSON.parse(configWriteInit?.body as string)).toEqual({ values: [[0, '2026-12-12']] })

    const [categoriasUrl, categoriasInit] = vi.mocked(fetch).mock.calls[5]
    expect(categoriasUrl as string).toContain(encodeURIComponent(rangeDe(ABAS.categorias.nome)))
    expect(categoriasUrl as string).toContain(':append')
    const categoriasBody = JSON.parse(categoriasInit?.body as string)
    expect(categoriasBody.values).toHaveLength(15 + 7)
    categoriasBody.values.forEach((linha: unknown[]) => {
      expect(typeof linha[0]).toBe('string')
      expect((linha[0] as string).length).toBeGreaterThan(0)
      expect(linha[5]).toBe('2026-12-12')
      expect(linha[6]).toBe('lucas@x.com')
    })
    const nomes = categoriasBody.values.map((linha: unknown[]) => linha[1])
    expect(nomes).toContain('Moradia')
    expect(nomes).toContain('Salário')
    expect(nomes.filter((n: string) => n === 'Outros')).toHaveLength(2)
    // Só o "Outros" de gasto é a categoria fixa (o de entrada não).
    const outros = categoriasBody.values.filter((linha: unknown[]) => linha[1] === 'Outros')
    expect(outros.map((linha: unknown[]) => [linha[2], linha[4]])).toEqual([
      ['gasto', 'outros'],
      ['entrada', ''],
    ])

    const [driveUrl, driveInit] = vi.mocked(fetch).mock.calls[6]
    expect(driveUrl as string).toBe('https://www.googleapis.com/drive/v3/files/planilha-1')
    expect(driveInit?.method).toBe('PATCH')
    expect(JSON.parse(driveInit?.body as string)).toEqual({
      appProperties: { schemaVersion: '2' },
    })
  })

  it('idempotente: tudo já existe e tem dados — só relê e sobe o schemaVersion de novo', async () => {
    const valueRanges = CHAVES_ABAS.map((chave) => {
      const colunas = nomesColunas(ABAS[chave])
      if (chave === 'config') {
        return { values: [colunas, [0, '2026-01-01']] }
      }
      if (chave === 'categorias') {
        return {
          values: [
            colunas,
            ['c1', 'Moradia', 'gasto', 'FALSE', '', '2026-01-01', 'lucas@x.com', ''],
          ],
        }
      }
      return { values: [colunas] }
    })

    vi.mocked(fetch)
      .mockResolvedValueOnce(
        makeResponse({
          sheets: [
            { properties: { title: 'teste' } },
            ...CHAVES_ABAS.map((chave) => ({ properties: { title: ABAS[chave].nome } })),
          ],
        }),
      )
      .mockResolvedValueOnce(makeResponse({ valueRanges }))
      .mockResolvedValueOnce(makeResponse({}))

    await migrarParaV2('planilha-1', '2026-12-12', 'lucas@x.com')

    expect(fetch).toHaveBeenCalledTimes(3)

    const [driveUrl, driveInit] = vi.mocked(fetch).mock.calls[2]
    expect(driveUrl as string).toBe('https://www.googleapis.com/drive/v3/files/planilha-1')
    expect(driveInit?.method).toBe('PATCH')
  })

  it('cabeçalho incompleto numa aba existente: acrescenta só o que falta, sem recriar a aba', async () => {
    const valueRanges = CHAVES_ABAS.map((chave) => {
      const colunas = nomesColunas(ABAS[chave])
      if (chave === 'pessoas') {
        return { values: [['id', 'nome']] } // faltam as demais colunas
      }
      if (chave === 'config') return { values: [colunas, [0, '2026-01-01']] }
      if (chave === 'categorias') {
        return {
          values: [colunas, ['c1', 'Moradia', 'gasto', 'FALSE', '', '2026-01-01', 'l@x.com', '']],
        }
      }
      return { values: [colunas] }
    })

    vi.mocked(fetch)
      .mockResolvedValueOnce(
        makeResponse({
          sheets: CHAVES_ABAS.map((chave) => ({ properties: { title: ABAS[chave].nome } })),
        }),
      )
      .mockResolvedValueOnce(makeResponse({ valueRanges }))
      .mockResolvedValueOnce(makeResponse({})) // escreve as colunas que faltam em `pessoas`
      .mockResolvedValueOnce(makeResponse({})) // PATCH

    await migrarParaV2('planilha-1', '2026-12-12', 'lucas@x.com')

    expect(fetch).toHaveBeenCalledTimes(4)
    const [headerUrl, headerInit] = vi.mocked(fetch).mock.calls[2]
    expect(headerUrl as string).toBe(
      'https://sheets.googleapis.com/v4/spreadsheets/planilha-1/values:batchUpdate',
    )
    const body = JSON.parse(headerInit?.body as string)
    expect(body.data).toHaveLength(1)
    expect(body.data[0].range).toBe(rangeDe(ABAS.pessoas.nome, 'C1'))
    const faltando = nomesColunas(ABAS.pessoas).filter((n) => n !== 'id' && n !== 'nome')
    expect(body.data[0].values).toEqual([faltando])
  })

  it('não grava schemaVersion 2 antes de garantir a estrutura (ordem das chamadas)', async () => {
    const ordem: string[] = []
    vi.mocked(fetch).mockImplementation((url, init) => {
      const method = (init as { method?: string } | undefined)?.method ?? 'GET'
      ordem.push(`${method} ${String(url)}`)
      if (String(url).includes('drive/v3/files/')) {
        return Promise.resolve(makeResponse({}))
      }
      if (String(url).includes('?fields=sheets')) {
        return Promise.resolve(makeResponse({ sheets: [] }))
      }
      if (String(url).includes('batchGet')) {
        return Promise.resolve(makeResponse({ valueRanges: CHAVES_ABAS.map(() => ({})) }))
      }
      return Promise.resolve(makeResponse({}))
    })

    await migrarParaV2('planilha-1', '2026-12-12', 'lucas@x.com')

    const indicePatch = ordem.findIndex((chamada) => chamada.includes('PATCH'))
    expect(indicePatch).toBe(ordem.length - 1)
  })
})
