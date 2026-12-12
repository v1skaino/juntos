import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ABAS, CHAVES_ABAS, nomesColunas } from '@/shared/service/contas/abas'
import { rangeDe } from '@/shared/service/contas/range'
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
    it('monta DadosContas com uma chamada batchGet, mapeando pelo cabeçalho real', async () => {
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
              // linha sem id: deve ser ignorada (finding 11)
              ['', 'Lixo', 'gasto', 'FALSE', '', '2026-01-01T00:00:00.000Z', 'lucas@x.com', ''],
            ],
          }
        }
        return { values: [nomesColunas(ABAS[chave])] }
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
        CHAVES_ABAS.map((chave) => rangeDe(ABAS[chave].nome)),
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
    it('garante o cabeçalho e usa append na aba certa, na ordem do cabeçalho real', async () => {
      // cabeçalho já existe e está completo: `garantirCabecalho` só lê, não escreve.
      vi.mocked(fetch)
        .mockResolvedValueOnce(makeResponse({ values: [nomesColunas(ABAS.cartoes)] }))
        .mockResolvedValueOnce(makeResponse({}))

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

      expect(fetch).toHaveBeenCalledTimes(2)
      const [url, init] = vi.mocked(fetch).mock.calls[1]
      const requestUrl = new URL(url as string)

      expect(requestUrl.pathname).toBe(
        `/v4/spreadsheets/planilha-1/values/${encodeURIComponent(rangeDe('Cartões'))}:append`,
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
      vi.mocked(fetch).mockResolvedValue(makeResponse({ values: [nomesColunas(ABAS.pessoas)] }))

      await contasService.inserir('planilha-1', 'pessoas', [
        { id: 'p1', nome: 'Lucas', criadoEm: 't', criadoPor: 'lucas@x.com' },
      ])
      await contasService.inserir('planilha-1', 'pessoas', [
        { id: 'p2', nome: 'Yasmin', criadoEm: 't', criadoPor: 'lucas@x.com' },
      ])

      expect(fetch).toHaveBeenCalledTimes(4)
      const appendCalls = vi
        .mocked(fetch)
        .mock.calls.filter(([url]) => (url as string).includes(':append'))
      expect(appendCalls).toHaveLength(2)

      const firstBody = JSON.parse(appendCalls[0][1]?.body as string)
      const secondBody = JSON.parse(appendCalls[1][1]?.body as string)
      expect(firstBody.values[0][0]).toBe('p1')
      expect(secondBody.values[0][0]).toBe('p2')
    })
  })

  describe('atualizar', () => {
    it('acha a linha pelo id e grava só as células que mudaram (values:batchUpdate)', async () => {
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
      expect(getUrl as string).toContain(encodeURIComponent(rangeDe('Pessoas')))

      const [putUrl, putInit] = vi.mocked(fetch).mock.calls[1]
      expect(putUrl as string).toBe(
        'https://sheets.googleapis.com/v4/spreadsheets/planilha-1/values:batchUpdate',
      )
      expect(putInit?.method).toBe('POST')

      const body = JSON.parse(putInit?.body as string)
      expect(body.valueInputOption).toBe('RAW')
      // só a célula do campo alterado (coluna `nome`, linha 3 — header + p1 + p2)
      expect(body.data).toEqual([
        { range: rangeDe('Pessoas', 'B3'), values: [['Yasmin Viscaino']] },
      ])
    })

    it('grava só os campos informados, mesmo quando mais de um muda', async () => {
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

      await contasService.atualizar('planilha-1', 'pessoas', 'p1', {
        nome: 'Lucas V.',
        arquivadaEm: '2026-05-01',
      })

      const [, putInit] = vi.mocked(fetch).mock.calls[1]
      const body = JSON.parse(putInit?.body as string)
      expect(body.data).toEqual(
        expect.arrayContaining([
          { range: rangeDe('Pessoas', 'B2'), values: [['Lucas V.']] },
          { range: rangeDe('Pessoas', 'C2'), values: [['2026-05-01']] },
        ]),
      )
      expect(body.data).toHaveLength(2)
    })

    it('campo undefined limpa a célula (grava vazio); campos ausentes não são tocados', async () => {
      vi.mocked(fetch)
        .mockResolvedValueOnce(
          makeResponse({
            values: [
              ['id', 'nome', 'arquivadaEm', 'criadoEm', 'criadoPor', 'apagadoEm'],
              ['p1', 'Lucas', '2026-01-01', 't', 'lucas@x.com', ''],
            ],
          }),
        )
        .mockResolvedValueOnce(makeResponse({}))

      await contasService.atualizar('planilha-1', 'pessoas', 'p1', { arquivadaEm: undefined })

      expect(fetch).toHaveBeenCalledTimes(2)
      const [, putInit] = vi.mocked(fetch).mock.calls[1]
      const body = JSON.parse(putInit?.body as string)
      expect(body.data).toEqual([{ range: rangeDe('Pessoas', 'C2'), values: [['']] }])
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

    it('cabeçalho sem a coluna necessária: acrescenta a coluna antes de gravar', async () => {
      vi.mocked(fetch)
        // lerTabela: cabeçalho ainda não tem `arquivadaEm`
        .mockResolvedValueOnce(
          makeResponse({
            values: [
              ['id', 'nome', 'criadoEm', 'criadoPor', 'apagadoEm'],
              ['p1', 'Lucas', 't', 'lucas@x.com', ''],
            ],
          }),
        )
        // garantirCabecalho: relê o cabeçalho
        .mockResolvedValueOnce(
          makeResponse({ values: [['id', 'nome', 'criadoEm', 'criadoPor', 'apagadoEm']] }),
        )
        // garantirCabecalho: escreve a coluna que falta
        .mockResolvedValueOnce(makeResponse({}))
        // grava a célula
        .mockResolvedValueOnce(makeResponse({}))

      await contasService.atualizar('planilha-1', 'pessoas', 'p1', { arquivadaEm: '2026-05-01' })

      expect(fetch).toHaveBeenCalledTimes(4)
      const [, putInit] = vi.mocked(fetch).mock.calls[3]
      const body = JSON.parse(putInit?.body as string)
      // `arquivadaEm` virou a 6ª coluna (F), linha 2
      expect(body.data).toEqual([{ range: rangeDe('Pessoas', 'F2'), values: [['2026-05-01']] }])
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
      expect(body.data).toEqual([
        { range: rangeDe('Pessoas', 'F2'), values: [['2026-05-01T00:00:00.000Z']] },
      ])
    })
  })
  describe('salvarConfig', () => {
    it('grava a linha da configuração (A2) na ordem do cabeçalho real', async () => {
      vi.mocked(fetch)
        .mockResolvedValueOnce(makeResponse({ values: [['dataInicio', 'saldoInicial']] }))
        .mockResolvedValueOnce(makeResponse({}))

      await contasService.salvarConfig('planilha-1', {
        saldoInicial: 12345,
        dataInicio: '2026-12-01',
      })

      expect(fetch).toHaveBeenCalledTimes(2)
      const [url, init] = vi.mocked(fetch).mock.calls[1]
      const requestUrl = new URL(url as string)
      expect(requestUrl.pathname).toBe(
        `/v4/spreadsheets/planilha-1/values/${encodeURIComponent(rangeDe('Configurações', 'A2'))}`,
      )
      expect(requestUrl.searchParams.get('valueInputOption')).toBe('RAW')
      expect(init?.method).toBe('PUT')
      expect(JSON.parse(init?.body as string).values).toEqual([['2026-12-01', 12345]])
    })
  })
})
