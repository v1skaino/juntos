import type { Config, DadosContas } from '@/shared/domain/contas/types'
import { ABAS, CHAVES_ABAS } from '@/shared/service/contas/abas'
import { garantirCabecalho, lerTabela } from '@/shared/service/contas/cabecalho'
import { linhaParaObjeto, objetoParaLinha, valorParaCelula } from '@/shared/service/contas/linhas'
import { colunaLetra, rangeDe } from '@/shared/service/contas/range'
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

// Garante o cabeçalho (acrescenta colunas que faltam, se for o caso) e
// acrescenta as linhas com `values:append` — nunca sobrescreve: duas
// chamadas seguidas só acrescentam linhas novas.
async function inserir<K extends keyof DadosContas>(
  planilhaId: string,
  aba: K,
  itens: object[],
): Promise<void> {
  const definicao = ABAS[aba]
  const header = await garantirCabecalho(planilhaId, aba)
  const linhas = itens.map((item) =>
    objetoParaLinha(header, definicao.colunas, item as Record<string, unknown>),
  )

  await googleFetch<void>(
    `${SHEETS_BASE_URL}/${planilhaId}/values/${encodeURIComponent(rangeDe(definicao.nome))}:append`,
    `Não foi possível adicionar dados na aba "${definicao.nome}"`,
    {
      method: 'POST',
      query: { valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS' },
      body: { values: linhas },
    },
  )
}

// Acha a linha pelo `id` (coluna mapeada pelo cabeçalho real) e grava só as
// células dos campos informados (`values:batchUpdate` com um range por
// célula) — nunca a linha inteira, para duas edições concorrentes em
// colunas diferentes não se atropelarem. Um campo presente em `campos` com
// valor `undefined` limpa a célula (grava vazio); campos ausentes de
// `campos` não são tocados. Se o cabeçalho não tiver alguma das colunas
// necessárias (versão mais nova do código rodando numa planilha mais
// antiga), acrescenta a coluna antes de gravar.
async function atualizar<K extends keyof DadosContas>(
  planilhaId: string,
  aba: K,
  id: string,
  campos: Record<string, unknown>,
): Promise<void> {
  const definicao = ABAS[aba]
  const { header: headerLido, linhas } = await lerTabela(planilhaId, definicao.nome)
  let header = headerLido

  const camposChaves = Object.keys(campos)
  const colunasFaltando = camposChaves.filter((nome) => !header.includes(nome))
  if (colunasFaltando.length > 0) {
    header = await garantirCabecalho(planilhaId, aba)
  }

  const idIndex = header.indexOf('id')
  const indiceLinha = linhas.findIndex((linha) => idIndex !== -1 && String(linha[idIndex]) === id)

  if (indiceLinha === -1) {
    throw new Error(`Não foi possível atualizar: o id "${id}" não existe em "${definicao.nome}"`)
  }

  const objetoAtual = linhaParaObjeto<Record<string, unknown>>(
    header,
    definicao.colunas,
    linhas[indiceLinha],
  )
  const objetoNovo = { ...objetoAtual, ...campos }
  const tipos = new Map(definicao.colunas.map((coluna) => [coluna.nome, coluna.tipo]))
  const numeroLinha = indiceLinha + 2 // +1 cabeçalho, +1 (1-based)

  const data = camposChaves.map((nomeColuna) => {
    const colIndex = header.indexOf(nomeColuna)
    if (colIndex === -1) {
      throw new Error(`Coluna "${nomeColuna}" não existe em "${definicao.nome}"`)
    }
    const tipo = tipos.get(nomeColuna) ?? 'texto'
    const celula = valorParaCelula(objetoNovo[nomeColuna], tipo, nomeColuna)
    const range = rangeDe(definicao.nome, `${colunaLetra(colIndex)}${numeroLinha}`)
    return { range, values: [[celula]] }
  })

  await googleFetch<void>(
    `${SHEETS_BASE_URL}/${planilhaId}/values:batchUpdate`,
    `Não foi possível atualizar o registro em "${definicao.nome}"`,
    {
      method: 'POST',
      body: { valueInputOption: 'RAW', data },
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
  inserir,
  atualizar,
  apagar,
  salvarConfig,
}
