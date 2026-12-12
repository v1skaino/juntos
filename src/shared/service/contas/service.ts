import type { PlanoDeEscrita } from '@/shared/domain/contas/editar-regra'
import type { Config, DadosContas } from '@/shared/domain/contas/types'
import { ABAS, CHAVES_ABAS } from '@/shared/service/contas/abas'
import { garantirCabecalho, lerTabela } from '@/shared/service/contas/cabecalho'
import { linhaParaObjeto, objetoParaLinha, valorParaCelula } from '@/shared/service/contas/linhas'
import { rangeDe } from '@/shared/service/contas/range'
import { googleFetch } from '@/shared/service/instance'

const SHEETS_BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets'

const CONFIG_PADRAO: Config = { saldoInicial: 0, dataInicio: '' }

type ValueRange = { values?: unknown[][] }
type BatchGetResponse = { valueRanges?: ValueRange[] }

// Lê todas as abas numa só chamada (`values:batchGet`) e monta `DadosContas`
// mapeando cada aba pelo seu próprio cabeçalho real (1ª linha devolvida),
// nunca pela posição declarada em `ABAS`. Linhas sem `id` são ignoradas
// (célula vazia nunca vira registro).
async function lerTudo(planilhaId: string): Promise<DadosContas> {
  const query = CHAVES_ABAS.map(
    (chave) => `ranges=${encodeURIComponent(rangeDe(ABAS[chave].nome))}`,
  ).join('&')
  const url = `${SHEETS_BASE_URL}/${planilhaId}/values:batchGet?${query}&majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`

  const resposta = await googleFetch<BatchGetResponse>(
    url,
    'Não foi possível ler os dados da planilha',
  )

  const valueRanges = resposta.valueRanges ?? []
  const dados = {} as Record<string, unknown>

  CHAVES_ABAS.forEach((chave, indice) => {
    const definicao = ABAS[chave]
    const linhasBrutas = valueRanges[indice]?.values ?? []
    const [header, ...linhasDados] = linhasBrutas
    const nomesHeader = (header ?? []).map((celula) => String(celula))
    const objetos = linhasDados.map((linha) =>
      linhaParaObjeto<Record<string, unknown>>(nomesHeader, definicao.colunas, linha),
    )

    if (chave === 'config') {
      dados.config = (objetos[0] as unknown as Config | undefined) ?? CONFIG_PADRAO
    } else {
      dados[chave] = objetos.filter(
        (objeto) => typeof objeto.id === 'string' && objeto.id.length > 0,
      )
    }
  })

  return dados as unknown as DadosContas
}

type CellData = { userEnteredValue?: { stringValue: string } | { numberValue: number } }
type SheetsMetadata = { sheets?: { properties?: { sheetId?: number; title?: string } }[] }

// Ids (`sheetId`) das abas por planilha, por título. Buscados uma vez e
// buscados de novo quando falta uma aba (criada depois) ou quando um
// `batchUpdate` falha (a aba pode ter sido recriada).
const sheetIdsPorPlanilha = new Map<string, Map<string, number>>()

async function buscarSheetIds(planilhaId: string): Promise<Map<string, number>> {
  const resposta = await googleFetch<SheetsMetadata>(
    `${SHEETS_BASE_URL}/${planilhaId}`,
    'Não foi possível ler as abas da planilha',
    { query: { fields: 'sheets.properties(sheetId,title)' } },
  )
  const ids = new Map<string, number>()
  for (const sheet of resposta.sheets ?? []) {
    const { title, sheetId } = sheet.properties ?? {}
    if (title !== undefined) ids.set(title, sheetId ?? 0)
  }
  sheetIdsPorPlanilha.set(planilhaId, ids)
  return ids
}

async function sheetIdsDe(planilhaId: string, titulos: string[]): Promise<Map<string, number>> {
  const emCache = sheetIdsPorPlanilha.get(planilhaId)
  const ids =
    emCache && titulos.every((t) => emCache.has(t)) ? emCache : await buscarSheetIds(planilhaId)
  const faltando = titulos.find((t) => !ids.has(t))
  if (faltando) throw new Error(`A aba "${faltando}" não existe na planilha`)
  return ids
}

// Célula já serializada (`valorParaCelula`) → `CellData` do Sheets. Texto
// vai sempre como `stringValue` (nunca interpretado, como no `RAW`); vazio
// vira `{}`, que com `fields: 'userEnteredValue'` limpa a célula.
function paraCellData(celula: unknown): CellData {
  if (celula === '' || celula === undefined || celula === null) return {}
  if (typeof celula === 'number') return { userEnteredValue: { numberValue: celula } }
  return { userEnteredValue: { stringValue: String(celula) } }
}

// Grava o plano inteiro (linhas novas e células atualizadas, em várias abas)
// numa única chamada `spreadsheets.batchUpdate`, que o Sheets aplica de forma
// atômica: ou tudo, ou nada. Antes, só lê (e garante cabeçalhos): o cabeçalho
// real de cada aba, as linhas das abas com atualização (para achar a linha
// pelo `id`) e os `sheetId`s. Um campo com valor `undefined` limpa a célula;
// campos ausentes não são tocados.
async function gravarPlanoAtomico(planilhaId: string, plano: PlanoDeEscrita): Promise<void> {
  const insercoes = (Object.entries(plano.inserir) as [keyof DadosContas, unknown][]).filter(
    (entrada): entrada is [keyof DadosContas, Record<string, unknown>[]] =>
      entrada[0] !== 'config' && Array.isArray(entrada[1]) && entrada[1].length > 0,
  )
  // Atualização sem campos não vira request nenhum: não lê nem chama a API.
  const atualizacoes = plano.atualizar.filter(
    (a) => a.aba !== 'config' && Object.keys(a.campos).length > 0,
  )
  if (insercoes.length === 0 && atualizacoes.length === 0) return

  const abas = [...new Set([...insercoes.map(([aba]) => aba), ...atualizacoes.map((a) => a.aba)])]
  const headers = new Map<keyof DadosContas, string[]>()
  const linhasPorAba = new Map<keyof DadosContas, unknown[][]>()
  for (const aba of abas) {
    headers.set(aba, await garantirCabecalho(planilhaId, aba))
    if (atualizacoes.some((a) => a.aba === aba)) {
      linhasPorAba.set(aba, (await lerTabela(planilhaId, ABAS[aba].nome)).linhas)
    }
  }

  const ids = await sheetIdsDe(
    planilhaId,
    abas.map((aba) => ABAS[aba].nome),
  )
  const sheetIdDe = (aba: keyof DadosContas) => ids.get(ABAS[aba].nome) as number

  const requests: object[] = []

  for (const [aba, itens] of insercoes) {
    const header = headers.get(aba) as string[]
    requests.push({
      appendCells: {
        sheetId: sheetIdDe(aba),
        fields: 'userEnteredValue',
        rows: itens.map((item) => ({
          values: objetoParaLinha(header, ABAS[aba].colunas, item).map(paraCellData),
        })),
      },
    })
  }

  for (const { aba, id, campos } of atualizacoes) {
    const definicao = ABAS[aba]
    const header = headers.get(aba) as string[]
    const linhas = linhasPorAba.get(aba) as unknown[][]
    const idIndex = header.indexOf('id')
    const indiceLinha = linhas.findIndex((linha) => String(linha[idIndex]) === id)
    if (indiceLinha === -1) {
      throw new Error(`Não foi possível atualizar: o id "${id}" não existe em "${definicao.nome}"`)
    }
    const linhaNaAba = indiceLinha + 1 // +1 cabeçalho (0-based)
    const tipos = new Map(definicao.colunas.map((coluna) => [coluna.nome, coluna.tipo]))

    for (const [nomeColuna, valor] of Object.entries(campos)) {
      const colIndex = header.indexOf(nomeColuna)
      if (colIndex === -1) {
        throw new Error(`Coluna "${nomeColuna}" não existe em "${definicao.nome}"`)
      }
      const celula = valorParaCelula(valor, tipos.get(nomeColuna) ?? 'texto', nomeColuna)
      requests.push({
        updateCells: {
          range: {
            sheetId: sheetIdDe(aba),
            startRowIndex: linhaNaAba,
            endRowIndex: linhaNaAba + 1,
            startColumnIndex: colIndex,
            endColumnIndex: colIndex + 1,
          },
          rows: [{ values: [paraCellData(celula)] }],
          fields: 'userEnteredValue',
        },
      })
    }
  }

  try {
    await googleFetch<void>(
      `${SHEETS_BASE_URL}/${planilhaId}:batchUpdate`,
      'Não foi possível salvar as mudanças na planilha',
      { method: 'POST', body: { requests } },
    )
  } catch (err) {
    sheetIdsPorPlanilha.delete(planilhaId)
    throw err
  }
}

// A aba de configuração tem uma linha só (sem `id`): grava a linha 2
// inteira, na ordem do cabeçalho real.
async function salvarConfig(planilhaId: string, config: Config): Promise<void> {
  const definicao = ABAS.config
  const header = await garantirCabecalho(planilhaId, 'config')
  const linha = objetoParaLinha(header, definicao.colunas, config as Record<string, unknown>)

  await googleFetch<void>(
    `${SHEETS_BASE_URL}/${planilhaId}/values/${encodeURIComponent(rangeDe(definicao.nome, 'A2'))}`,
    'Não foi possível salvar a configuração',
    { method: 'PUT', query: { valueInputOption: 'RAW' }, body: { values: [linha] } },
  )
}

export const contasService = {
  lerTudo,
  gravarPlanoAtomico,
  salvarConfig,
}
