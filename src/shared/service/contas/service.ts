import type { Config, DadosContas } from '@/shared/domain/contas/types'
import { ABAS, CHAVES_ABAS } from '@/shared/service/contas/abas'
import { linhaParaObjeto, objetoParaLinha } from '@/shared/service/contas/linhas'
import { googleFetch } from '@/shared/service/instance'

const SHEETS_BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets'

const CONFIG_PADRAO: Config = { saldoInicial: 0, dataInicio: '' }

type ValueRange = { values?: unknown[][] }

type BatchGetResponse = { valueRanges?: ValueRange[] }

type ValuesResponse = { values?: unknown[][] }

// Letra de coluna do Sheets (A, B, ..., Z, AA, AB, ...) a partir de um
// índice 0-based.
function colunaLetra(indiceBase0: number): string {
  let n = indiceBase0 + 1
  let letra = ''
  while (n > 0) {
    const resto = (n - 1) % 26
    letra = String.fromCharCode(65 + resto) + letra
    n = Math.floor((n - 1) / 26)
  }
  return letra
}

async function lerAba(planilhaId: string, nome: string): Promise<unknown[][]> {
  const resposta = await googleFetch<ValuesResponse>(
    `${SHEETS_BASE_URL}/${planilhaId}/values/${encodeURIComponent(nome)}`,
    `Não foi possível ler a aba "${nome}" da planilha`,
    { query: { valueRenderOption: 'UNFORMATTED_VALUE' } },
  )
  return resposta.values ?? []
}

async function lerTudo(planilhaId: string): Promise<DadosContas> {
  const query = CHAVES_ABAS.map((chave) => `ranges=${encodeURIComponent(ABAS[chave].nome)}`).join(
    '&',
  )
  const url = `${SHEETS_BASE_URL}/${planilhaId}/values:batchGet?${query}&majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`

  const resposta = await googleFetch<BatchGetResponse>(
    url,
    'Não foi possível ler os dados da planilha',
  )

  const valueRanges = resposta.valueRanges ?? []
  const dados = {} as Record<string, unknown>

  CHAVES_ABAS.forEach((chave, indice) => {
    const definicao = ABAS[chave]
    const linhas = valueRanges[indice]?.values ?? []
    const objetos = linhas.slice(1).map((linha) => linhaParaObjeto(definicao.colunas, linha))

    if (chave === 'config') {
      dados.config = (objetos[0] as Config | undefined) ?? CONFIG_PADRAO
    } else {
      dados[chave] = objetos
    }
  })

  return dados as unknown as DadosContas
}

async function inserir<K extends keyof DadosContas>(
  planilhaId: string,
  aba: K,
  itens: object[],
): Promise<void> {
  const definicao = ABAS[aba]
  const linhas = itens.map((item) =>
    objetoParaLinha(definicao.colunas, item as Record<string, unknown>),
  )

  await googleFetch<void>(
    `${SHEETS_BASE_URL}/${planilhaId}/values/${encodeURIComponent(definicao.nome)}:append`,
    `Não foi possível adicionar dados na aba "${definicao.nome}"`,
    {
      method: 'POST',
      query: { valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS' },
      body: { values: linhas },
    },
  )
}

async function atualizar<K extends keyof DadosContas>(
  planilhaId: string,
  aba: K,
  id: string,
  campos: Record<string, unknown>,
): Promise<void> {
  const definicao = ABAS[aba]
  const linhas = await lerAba(planilhaId, definicao.nome)

  const indiceLinha = linhas.findIndex((linha, indice) => indice > 0 && String(linha[0]) === id)

  if (indiceLinha === -1) {
    throw new Error(`Não foi possível atualizar: o id "${id}" não existe em "${definicao.nome}"`)
  }

  const objetoAtual = linhaParaObjeto(definicao.colunas, linhas[indiceLinha])
  const objetoNovo = { ...objetoAtual, ...campos }
  const novaLinha = objetoParaLinha(definicao.colunas, objetoNovo)

  const numeroLinha = indiceLinha + 1
  const ultimaColuna = colunaLetra(definicao.colunas.length - 1)
  const range = `${definicao.nome}!A${numeroLinha}:${ultimaColuna}${numeroLinha}`

  await googleFetch<void>(
    `${SHEETS_BASE_URL}/${planilhaId}/values/${encodeURIComponent(range)}`,
    `Não foi possível atualizar o registro em "${definicao.nome}"`,
    {
      method: 'PUT',
      query: { valueInputOption: 'RAW' },
      body: { values: [novaLinha] },
    },
  )
}

async function apagar<K extends keyof DadosContas>(
  planilhaId: string,
  aba: K,
  id: string,
  quando: string,
): Promise<void> {
  await atualizar(planilhaId, aba, id, { apagadoEm: quando })
}

export const contasService = {
  lerTudo,
  inserir,
  atualizar,
  apagar,
}
