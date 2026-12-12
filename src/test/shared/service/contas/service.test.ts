import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ABAS, CHAVES_ABAS } from '@/shared/service/contas/abas'
import { contasService } from '@/shared/service/contas/service'
import { configureGoogleApi } from '@/shared/service/instance'

function makeResponse(body: unknown, status = 200): Response {
  return {
    status,
    ok: status < 400,
    json: () => Promise.resolve(body),
  } as Response
}

describe('contasService', () => {
  beforeEach(() => {
    configureGoogleApi({ getAccessToken: () => 'tok', onUnauthorized: () => undefined })
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('lerTudo', () => {
    it('monta DadosContas com uma chamada batchGet', async () => {
      const valueRanges = CHAVES_ABAS.map((chave) => {
        if (chave === 'config') {
          return {
            values: [
              ['saldoInicial', 'dataInicio'],
              [0, '2026-01-01'],
            ],
          }
        }
        if (chave === 'categorias') {
          return {
            values: [
              ['id', 'nome', 'tipo', 'escondida', 'fixa', 'criadoEm', 'criadoPor', 'apagadoEm'],
              [
                'c1',
                'Moradia',
                'gasto',
                'FALSE',
                '',
                '2026-01-01T00:00:00.000Z',
                'lucas@x.com',
                '',
              ],
            ],
          }
        }
        return { values: [ABAS[chave].colunas] }
      })

      vi.mocked(fetch).mockResolvedValueOnce(makeResponse({ valueRanges }))

      const dados = await contasService.lerTudo('planilha-1')

      expect(fetch).toHaveBeenCalledTimes(1)
      const [url] = vi.mocked(fetch).mock.calls[0]
      const requestUrl = new URL(url as string)

      expect(requestUrl.origin + requestUrl.pathname).toBe(
        'https://sheets.googleapis.com/v4/spreadsheets/planilha-1/values:batchGet',
      )
      expect(requestUrl.searchParams.getAll('ranges')).toEqual(
        CHAVES_ABAS.map((chave) => ABAS[chave].nome),
      )
      expect(requestUrl.searchParams.get('majorDimension')).toBe('ROWS')
      expect(requestUrl.searchParams.get('valueRenderOption')).toBe('UNFORMATTED_VALUE')

      expect(dados.config).toEqual({ saldoInicial: 0, dataInicio: '2026-01-01' })
      expect(dados.categorias).toEqual([
        {
          id: 'c1',
          nome: 'Moradia',
          tipo: 'gasto',
          escondida: false,
          criadoEm: '2026-01-01T00:00:00.000Z',
          criadoPor: 'lucas@x.com',
        },
      ])
      expect(dados.pessoas).toEqual([])
      expect(dados.preferencias).toEqual([])
    })

    it('aba sem values nenhum vira lista vazia (config usa o padrão)', async () => {
      const valueRanges = CHAVES_ABAS.map(() => ({}))
      vi.mocked(fetch).mockResolvedValueOnce(makeResponse({ valueRanges }))

      const dados = await contasService.lerTudo('planilha-1')

      expect(dados.config).toEqual({ saldoInicial: 0, dataInicio: '' })
      expect(dados.contas).toEqual([])
    })
  })

  describe('inserir', () => {
    it('usa append na aba certa', async () => {
      vi.mocked(fetch).mockResolvedValueOnce(makeResponse({}))

      await contasService.inserir('planilha-1', 'cartoes', [
        {
          id: 'card-1',
          apelido: 'Nubank',
          cor: '#000',
          dono: 'lucas@x.com',
          diaFechamento: 20,
          diaVencimento: 5,
          limite: 500000,
          criadoEm: '2026-01-01T00:00:00.000Z',
          criadoPor: 'lucas@x.com',
        },
      ])

      expect(fetch).toHaveBeenCalledTimes(1)
      const [url, init] = vi.mocked(fetch).mock.calls[0]
      const requestUrl = new URL(url as string)

      expect(requestUrl.origin + requestUrl.pathname).toBe(
        `https://sheets.googleapis.com/v4/spreadsheets/planilha-1/values/${encodeURIComponent('Cartões')}:append`,
      )
      expect(requestUrl.searchParams.get('valueInputOption')).toBe('RAW')
      expect(requestUrl.searchParams.get('insertDataOption')).toBe('INSERT_ROWS')
      expect(init?.method).toBe('POST')

      const body = JSON.parse(init?.body as string)
      expect(body.values).toEqual([
        [
          'card-1',
          'Nubank',
          '#000',
          '',
          'lucas@x.com',
          20,
          5,
          500000,
          '',
          '2026-01-01T00:00:00.000Z',
          'lucas@x.com',
          '',
        ],
      ])
    })

    it('dois inserir seguidos não se sobrescrevem (append)', async () => {
      vi.mocked(fetch).mockResolvedValue(makeResponse({}))

      await contasService.inserir('planilha-1', 'pessoas', [
        { id: 'p1', nome: 'Lucas', criadoEm: 't', criadoPor: 'lucas@x.com' },
      ])
      await contasService.inserir('planilha-1', 'pessoas', [
        { id: 'p2', nome: 'Yasmin', criadoEm: 't', criadoPor: 'lucas@x.com' },
      ])

      expect(fetch).toHaveBeenCalledTimes(2)
      vi.mocked(fetch).mock.calls.forEach(([url, init]) => {
        expect(url as string).toContain(':append')
        expect(init?.method).toBe('POST')
      })

      const firstBody = JSON.parse(vi.mocked(fetch).mock.calls[0][1]?.body as string)
      const secondBody = JSON.parse(vi.mocked(fetch).mock.calls[1][1]?.body as string)
      expect(firstBody.values[0][0]).toBe('p1')
      expect(secondBody.values[0][0]).toBe('p2')
    })
  })

  describe('atualizar', () => {
    it('acha a linha pelo id relendo a coluna e grava só ela', async () => {
      vi.mocked(fetch)
        .mockResolvedValueOnce(
          makeResponse({
            values: [
              ['id', 'nome', 'arquivadaEm', 'criadoEm', 'criadoPor', 'apagadoEm'],
              ['p1', 'Lucas', '', 't', 'lucas@x.com', ''],
              ['p2', 'Yasmin', '', 't', 'lucas@x.com', ''],
            ],
          }),
        )
        .mockResolvedValueOnce(makeResponse({}))

      await contasService.atualizar('planilha-1', 'pessoas', 'p2', { nome: 'Yasmin Viscaino' })

      expect(fetch).toHaveBeenCalledTimes(2)

      const [getUrl] = vi.mocked(fetch).mock.calls[0]
      expect(getUrl as string).toContain(encodeURIComponent('Pessoas'))

      const [putUrl, putInit] = vi.mocked(fetch).mock.calls[1]
      const requestUrl = new URL(putUrl as string)
      expect(requestUrl.pathname).toBe(
        `/v4/spreadsheets/planilha-1/values/${encodeURIComponent('Pessoas!A3:F3')}`,
      )
      expect(requestUrl.searchParams.get('valueInputOption')).toBe('RAW')
      expect(putInit?.method).toBe('PUT')

      const body = JSON.parse(putInit?.body as string)
      expect(body.values).toEqual([['p2', 'Yasmin Viscaino', '', 't', 'lucas@x.com', '']])
    })

    it('id inexistente lança erro', async () => {
      vi.mocked(fetch).mockResolvedValueOnce(
        makeResponse({
          values: [
            ['id', 'nome', 'arquivadaEm', 'criadoEm', 'criadoPor', 'apagadoEm'],
            ['p1', 'Lucas', '', 't', 'lucas@x.com', ''],
          ],
        }),
      )

      await expect(
        contasService.atualizar('planilha-1', 'pessoas', 'nao-existe', { nome: 'X' }),
      ).rejects.toThrow()
      expect(fetch).toHaveBeenCalledTimes(1)
    })
  })

  describe('apagar', () => {
    it('marca apagadoEm na linha encontrada', async () => {
      vi.mocked(fetch)
        .mockResolvedValueOnce(
          makeResponse({
            values: [
              ['id', 'nome', 'arquivadaEm', 'criadoEm', 'criadoPor', 'apagadoEm'],
              ['p1', 'Lucas', '', 't', 'lucas@x.com', ''],
            ],
          }),
        )
        .mockResolvedValueOnce(makeResponse({}))

      await contasService.apagar('planilha-1', 'pessoas', 'p1', '2026-05-01T00:00:00.000Z')

      const [, putInit] = vi.mocked(fetch).mock.calls[1]
      const body = JSON.parse(putInit?.body as string)
      expect(body.values).toEqual([
        ['p1', 'Lucas', '', 't', 'lucas@x.com', '2026-05-01T00:00:00.000Z'],
      ])
    })
  })
})
