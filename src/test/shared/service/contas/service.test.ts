import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlanoDeEscrita } from '@/shared/domain/contas/editar-regra'
import type { Cartao } from '@/shared/domain/contas/types'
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

  describe('gravarPlanoAtomico', () => {
    const HEADER_CONTAS = nomesColunas(ABAS.contas)
    const HEADER_CARTOES = nomesColunas(ABAS.cartoes)

    function linhaConta(id: string): unknown[] {
      return HEADER_CONTAS.map((nome) => (nome === 'id' ? id : ''))
    }

    type Abas = Record<string, { sheetId: number; header: string[]; linhas?: unknown[][] }>

    // Responde cada chamada pela URL: cabeçalho (`!1:1`), aba inteira,
    // metadados (`fields=`) e o `:batchUpdate`.
    function rotear(abas: Abas, metadados: string[] = Object.keys(abas)) {
      vi.mocked(fetch).mockImplementation(async (entrada, init) => {
        const url = decodeURIComponent(String(entrada))
        if (url.includes(':batchUpdate')) return makeResponse({})
        if (url.includes('fields=')) {
          return makeResponse({
            sheets: metadados.map((title) => ({
              properties: { title, sheetId: abas[title]?.sheetId ?? 99 },
            })),
          })
        }
        for (const [nome, aba] of Object.entries(abas)) {
          if (url.includes(`${rangeDe(nome, '1:1')}`)) return makeResponse({ values: [aba.header] })
          if (url.includes(`/values/${rangeDe(nome)}`)) {
            return makeResponse({ values: [aba.header, ...(aba.linhas ?? [])] })
          }
        }
        throw new Error(`chamada inesperada: ${init?.method ?? 'GET'} ${url}`)
      })
    }

    function chamadasBatchUpdate() {
      return vi.mocked(fetch).mock.calls.filter(([url]) => String(url).includes(':batchUpdate'))
    }

    it('grava tudo num único batchUpdate: appendCells e updateCells nas linhas achadas pelo id', async () => {
      rotear({
        Cartões: { sheetId: 11, header: HEADER_CARTOES },
        Contas: {
          sheetId: 22,
          header: HEADER_CONTAS,
          linhas: [linhaConta('c1'), linhaConta('c2')],
        },
      })

      await contasService.gravarPlanoAtomico('planilha-a', {
        inserir: {
          cartoes: [
            {
              id: 'card-1',
              apelido: 'Nubank',
              cor: '#000',
              dono: 'lucas@x.com',
              diaFechamento: 20,
              diaVencimento: 5,
              limite: 500000,
              criadoEm: '2026-01-01',
              criadoPor: 'lucas@x.com',
            },
          ],
        },
        atualizar: [
          {
            aba: 'contas',
            id: 'c2',
            campos: { descricao: 'Sofá', valoresParcelas: [100, 200], ateMes: undefined },
          },
        ],
      })

      const batches = chamadasBatchUpdate()
      expect(batches).toHaveLength(1)
      const [url, init] = batches[0]
      expect(String(url)).toBe(
        'https://sheets.googleapis.com/v4/spreadsheets/planilha-a:batchUpdate',
      )
      expect(init?.method).toBe('POST')
      // nenhuma escrita fora do batchUpdate
      expect(
        vi.mocked(fetch).mock.calls.filter(([, i]) => i?.method && i.method !== 'GET'),
      ).toHaveLength(1)

      const { requests } = JSON.parse(init?.body as string)
      const texto = (v: string) => ({ userEnteredValue: { stringValue: v } })
      const numero = (v: number) => ({ userEnteredValue: { numberValue: v } })
      expect(requests).toContainEqual({
        appendCells: {
          sheetId: 11,
          fields: 'userEnteredValue',
          rows: [
            {
              values: [
                texto('card-1'),
                texto('Nubank'),
                texto('#000'),
                {},
                texto('lucas@x.com'),
                numero(20),
                numero(5),
                numero(500000),
                {},
                texto('2026-01-01'),
                texto('lucas@x.com'),
                {},
              ],
            },
          ],
        },
      })

      const celula = (coluna: string, valor: object) => ({
        updateCells: {
          range: {
            sheetId: 22,
            startRowIndex: 2,
            endRowIndex: 3,
            startColumnIndex: HEADER_CONTAS.indexOf(coluna),
            endColumnIndex: HEADER_CONTAS.indexOf(coluna) + 1,
          },
          rows: [{ values: [valor] }],
          fields: 'userEnteredValue',
        },
      })
      expect(requests).toContainEqual(celula('descricao', texto('Sofá')))
      expect(requests).toContainEqual(celula('valoresParcelas', texto('[100,200]')))
      // undefined limpa a célula
      expect(requests).toContainEqual(celula('ateMes', {}))
      expect(requests).toHaveLength(4)
    })

    it('id inexistente lança erro sem gravar nada', async () => {
      rotear({ Contas: { sheetId: 22, header: HEADER_CONTAS, linhas: [linhaConta('c1')] } })

      await expect(
        contasService.gravarPlanoAtomico('planilha-b', {
          inserir: {},
          atualizar: [{ aba: 'contas', id: 'nao-existe', campos: { descricao: 'x' } }],
        }),
      ).rejects.toThrow('o id "nao-existe" não existe em "Contas"')
      expect(chamadasBatchUpdate()).toHaveLength(0)
    })

    it('centavos não inteiro lança erro sem gravar nada', async () => {
      rotear({ Contas: { sheetId: 22, header: HEADER_CONTAS, linhas: [linhaConta('c1')] } })

      await expect(
        contasService.gravarPlanoAtomico('planilha-c', {
          inserir: {},
          atualizar: [{ aba: 'contas', id: 'c1', campos: { valorTotal: 10.5 } }],
        }),
      ).rejects.toThrow('centavos inteiro')
      expect(chamadasBatchUpdate()).toHaveLength(0)
    })

    it('guarda os ids das abas por planilha e busca de novo quando falta uma aba', async () => {
      const abas: Abas = {
        Contas: { sheetId: 22, header: HEADER_CONTAS, linhas: [linhaConta('c1')] },
        Cartões: { sheetId: 11, header: HEADER_CARTOES },
      }
      const plano = (aba: 'contas' | 'cartoes'): PlanoDeEscrita =>
        aba === 'contas'
          ? { inserir: {}, atualizar: [{ aba, id: 'c1', campos: { descricao: 'x' } }] }
          : {
              inserir: { cartoes: [{ id: 'k', criadoEm: 't', criadoPor: 'l' } as Cartao] },
              atualizar: [],
            }
      const buscasDeMetadados = () =>
        vi.mocked(fetch).mock.calls.filter(([url]) => String(url).includes('fields=')).length

      rotear(abas, ['Contas'])
      await contasService.gravarPlanoAtomico('planilha-d', plano('contas'))
      await contasService.gravarPlanoAtomico('planilha-d', plano('contas'))
      expect(buscasDeMetadados()).toBe(1)

      // aba criada depois: não está no cache, busca de novo
      rotear(abas, ['Contas', 'Cartões'])
      await contasService.gravarPlanoAtomico('planilha-d', plano('cartoes'))
      expect(buscasDeMetadados()).toBe(2)
      const { requests } = JSON.parse(chamadasBatchUpdate().at(-1)?.[1]?.body as string)
      expect(requests[0].appendCells.sheetId).toBe(11)
    })

    it('plano vazio não chama a API', async () => {
      await contasService.gravarPlanoAtomico('planilha-e', { inserir: {}, atualizar: [] })
      expect(fetch).not.toHaveBeenCalled()
    })

    it('plano só com atualizações sem campos não chama a API', async () => {
      await contasService.gravarPlanoAtomico('planilha-f', {
        inserir: { contas: [] },
        atualizar: [{ aba: 'contas', id: 'conta-1', campos: {} }],
      })
      expect(fetch).not.toHaveBeenCalled()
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
