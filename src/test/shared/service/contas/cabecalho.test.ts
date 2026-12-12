import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ABAS } from '@/shared/service/contas/abas'
import { garantirCabecalho, lerCabecalho, lerTabela } from '@/shared/service/contas/cabecalho'
import { configureGoogleApi } from '@/shared/service/instance'

function makeResponse(body: unknown, status = 200): Response {
  return {
    status,
    ok: status < 400,
    json: () => Promise.resolve(body),
  } as Response
}

describe('lerCabecalho', () => {
  beforeEach(() => {
    configureGoogleApi({ getAccessToken: () => 'tok', onUnauthorized: () => undefined })
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lê só a primeira linha, com o nome da aba entre aspas', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(makeResponse({ values: [['id', 'nome']] }))

    const header = await lerCabecalho('planilha-1', 'Exceções de parcela')

    const [url] = vi.mocked(fetch).mock.calls[0]
    expect(url as string).toContain(encodeURIComponent("'Exceções de parcela'!1:1"))
    expect(header).toEqual(['id', 'nome'])
  })

  it('aba vazia (sem cabeçalho ainda) devolve lista vazia', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(makeResponse({}))

    expect(await lerCabecalho('planilha-1', 'Pessoas')).toEqual([])
  })
})

describe('lerTabela', () => {
  beforeEach(() => {
    configureGoogleApi({ getAccessToken: () => 'tok', onUnauthorized: () => undefined })
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('devolve cabeçalho e linhas de dados separados', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      makeResponse({
        values: [
          ['id', 'nome'],
          ['p1', 'Lucas'],
        ],
      }),
    )

    const tabela = await lerTabela('planilha-1', 'Pessoas')

    expect(tabela).toEqual({ header: ['id', 'nome'], linhas: [['p1', 'Lucas']] })
  })

  it('aba totalmente vazia devolve header e linhas vazios', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(makeResponse({}))

    expect(await lerTabela('planilha-1', 'Pessoas')).toEqual({ header: [], linhas: [] })
  })
})

describe('garantirCabecalho', () => {
  beforeEach(() => {
    configureGoogleApi({ getAccessToken: () => 'tok', onUnauthorized: () => undefined })
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('aba sem cabeçalho nenhum: escreve o cabeçalho completo e devolve ele', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(makeResponse({})).mockResolvedValueOnce(makeResponse({}))

    const header = await garantirCabecalho('planilha-1', 'pessoas')

    expect(fetch).toHaveBeenCalledTimes(2)
    const [, writeInit] = vi.mocked(fetch).mock.calls[1]
    const [writeUrl] = vi.mocked(fetch).mock.calls[1]
    expect(writeUrl as string).toContain(encodeURIComponent("'Pessoas'!A1"))
    expect(writeInit?.method).toBe('PUT')
    expect(JSON.parse(writeInit?.body as string)).toEqual({
      values: [ABAS.pessoas.colunas.map((c) => c.nome)],
    })
    expect(header).toEqual(ABAS.pessoas.colunas.map((c) => c.nome))
  })

  it('cabeçalho já completo: não escreve nada', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      makeResponse({ values: [ABAS.pessoas.colunas.map((c) => c.nome)] }),
    )

    const header = await garantirCabecalho('planilha-1', 'pessoas')

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(header).toEqual(ABAS.pessoas.colunas.map((c) => c.nome))
  })

  it('cabeçalho incompleto: acrescenta só as colunas que faltam, no fim', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(makeResponse({ values: [['id', 'nome']] }))
      .mockResolvedValueOnce(makeResponse({}))

    const header = await garantirCabecalho('planilha-1', 'pessoas')

    const [writeUrl, writeInit] = vi.mocked(fetch).mock.calls[1]
    expect(writeUrl as string).toContain(encodeURIComponent("'Pessoas'!C1"))
    const faltando = ABAS.pessoas.colunas
      .map((c) => c.nome)
      .filter((n) => n !== 'id' && n !== 'nome')
    expect(JSON.parse(writeInit?.body as string)).toEqual({ values: [faltando] })
    expect(header).toEqual(['id', 'nome', ...faltando])
  })
})
