import { APP_MARK } from '@/shared/config/google/app-file'
import type { Categoria, Data, DadosContas } from '@/shared/domain/contas/types'
import { ABAS, CHAVES_ABAS, nomesColunas } from '@/shared/service/contas/abas'
import { objetoParaLinha } from '@/shared/service/contas/linhas'
import { colunaLetra, rangeDe } from '@/shared/service/contas/range'
import { googleFetch } from '@/shared/service/instance'

const SHEETS_BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets'
const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files'

// Categorias padrão da spec (seção "Categorias"). `FIXA_POR_NOME` marca as
// que o domínio reconhece pelo nome (empréstimos, dívidas, impostos e o
// "Outros" usado no ajuste de fatura).
const CATEGORIAS_GASTO = [
  'Moradia',
  'Contas da casa',
  'Alimentação',
  'Mercado',
  'Mobilidade',
  'Saúde',
  'Lazer',
  'Assinaturas',
  'Compras',
  'Educação',
  'Pets',
  'Impostos',
  'Dívidas',
  'Emprestado',
  'Outros',
]

const CATEGORIAS_ENTRADA = [
  'Salário',
  'Freela',
  'Bônus',
  'Prêmio',
  'Reembolso',
  'Rendimento',
  'Outros',
]

const FIXA_POR_NOME: Record<string, Categoria['fixa']> = {
  Impostos: 'impostos',
  Dívidas: 'dividas',
  Emprestado: 'emprestado',
  Outros: 'outros',
}

function criarCategoria(
  nome: string,
  tipo: Categoria['tipo'],
  hoje: Data,
  criadoPor: string,
): Categoria {
  // Só categorias de gasto são fixas (a entrada "Outros" é uma categoria comum).
  const fixa = tipo === 'gasto' ? FIXA_POR_NOME[nome] : undefined
  return {
    id: crypto.randomUUID(),
    nome,
    tipo,
    escondida: false,
    ...(fixa ? { fixa } : {}),
    criadoEm: hoje,
    criadoPor,
  }
}

function categoriasPadrao(hoje: Data, criadoPor: string): Categoria[] {
  return [
    ...CATEGORIAS_GASTO.map((nome) => criarCategoria(nome, 'gasto', hoje, criadoPor)),
    ...CATEGORIAS_ENTRADA.map((nome) => criarCategoria(nome, 'entrada', hoje, criadoPor)),
  ]
}

async function listarAbasExistentes(planilhaId: string): Promise<string[]> {
  const resposta = await googleFetch<{ sheets?: { properties?: { title?: string } }[] }>(
    `${SHEETS_BASE_URL}/${planilhaId}`,
    'Não foi possível ler as abas existentes na planilha',
    { query: { fields: 'sheets.properties.title' } },
  )

  return (resposta.sheets ?? []).map((sheet) => sheet.properties?.title ?? '')
}

async function criarAbas(planilhaId: string, chaves: (keyof DadosContas)[]): Promise<void> {
  await googleFetch<void>(
    `${SHEETS_BASE_URL}/${planilhaId}:batchUpdate`,
    'Não foi possível criar as abas que faltam na planilha',
    {
      method: 'POST',
      body: {
        requests: chaves.map((chave) => ({
          addSheet: { properties: { title: ABAS[chave].nome } },
        })),
      },
    },
  )
}

// Lê as duas primeiras linhas (cabeçalho + 1ª linha de dados, se houver) de
// todas as abas numa só chamada: a 1ª decide se falta cabeçalho (ou alguma
// coluna nova); a 2ª, se falta semear `config`/`categorias`.
async function lerPrimeirasLinhas(
  planilhaId: string,
  chaves: (keyof DadosContas)[],
): Promise<Record<string, unknown[][]>> {
  const query = chaves
    .map((chave) => `ranges=${encodeURIComponent(rangeDe(ABAS[chave].nome, '1:2'))}`)
    .join('&')
  const url = `${SHEETS_BASE_URL}/${planilhaId}/values:batchGet?${query}&majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE`

  const resposta = await googleFetch<{ valueRanges?: { values?: unknown[][] }[] }>(
    url,
    'Não foi possível ler o estado atual das abas',
  )

  const mapa: Record<string, unknown[][]> = {}
  chaves.forEach((chave, indice) => {
    mapa[chave] = resposta.valueRanges?.[indice]?.values ?? []
  })
  return mapa
}

async function marcarSchemaVersion2(planilhaId: string): Promise<void> {
  await googleFetch<void>(
    `${DRIVE_FILES_URL}/${planilhaId}`,
    'Não foi possível atualizar a versão da planilha no Drive',
    {
      method: 'PATCH',
      body: { appProperties: { schemaVersion: APP_MARK.schemaVersion } },
    },
  )
}

// Migração/garantia da estrutura v2 (regras + eventos). Idempotente e
// baseada no conteúdo real de cada aba — nunca confia numa flag: cria as
// abas que faltam, acrescenta (nunca reordena) as colunas que faltam no
// cabeçalho de cada aba, semeia `config` só se não tiver linha de dados,
// semeia as categorias padrão só se `categorias` não tiver nenhuma linha, e
// só então sobe `schemaVersion` para `'2'` no Drive — a última coisa que
// esta função faz, depois de tudo verificado/gravado.
export async function migrarParaV2(
  planilhaId: string,
  hoje: Data,
  criadoPor: string,
): Promise<void> {
  const titulosExistentes = await listarAbasExistentes(planilhaId)
  const abasFaltando = CHAVES_ABAS.filter((chave) => !titulosExistentes.includes(ABAS[chave].nome))

  if (abasFaltando.length > 0) {
    await criarAbas(planilhaId, abasFaltando)
  }

  const primeirasLinhas = await lerPrimeirasLinhas(planilhaId, CHAVES_ABAS)

  const escritasCabecalho: { range: string; values: unknown[][] }[] = []
  const cabecalhoFinal: Record<string, string[]> = {}
  let configTemDados = false
  let categoriasTemDados = false

  CHAVES_ABAS.forEach((chave) => {
    const definicao = ABAS[chave]
    const colunasEsperadas = nomesColunas(definicao)
    const linhas = primeirasLinhas[chave] ?? []
    const atual = (linhas[0] ?? []).map((celula) => String(celula))

    if (atual.length === 0) {
      escritasCabecalho.push({ range: rangeDe(definicao.nome, 'A1'), values: [colunasEsperadas] })
      cabecalhoFinal[chave] = colunasEsperadas
    } else {
      const faltando = colunasEsperadas.filter((nome) => !atual.includes(nome))
      if (faltando.length > 0) {
        const colunaInicial = colunaLetra(atual.length)
        escritasCabecalho.push({
          range: rangeDe(definicao.nome, `${colunaInicial}1`),
          values: [faltando],
        })
      }
      cabecalhoFinal[chave] = [...atual, ...faltando]
    }

    if (chave === 'config') {
      configTemDados = Boolean(linhas[1] && linhas[1].length > 0)
    }
    if (chave === 'categorias') {
      categoriasTemDados = Boolean(linhas[1] && linhas[1].length > 0)
    }
  })

  if (escritasCabecalho.length > 0) {
    await googleFetch<void>(
      `${SHEETS_BASE_URL}/${planilhaId}/values:batchUpdate`,
      'Não foi possível escrever o cabeçalho das abas',
      {
        method: 'POST',
        body: { valueInputOption: 'RAW', data: escritasCabecalho },
      },
    )
  }

  if (!configTemDados) {
    const linha = objetoParaLinha(cabecalhoFinal.config, ABAS.config.colunas, {
      saldoInicial: 0,
      dataInicio: hoje,
    })
    await googleFetch<void>(
      `${SHEETS_BASE_URL}/${planilhaId}/values/${encodeURIComponent(rangeDe(ABAS.config.nome, 'A2'))}`,
      'Não foi possível gravar a configuração inicial',
      { method: 'PUT', query: { valueInputOption: 'RAW' }, body: { values: [linha] } },
    )
  }

  if (!categoriasTemDados) {
    const linhas = categoriasPadrao(hoje, criadoPor).map((categoria) =>
      objetoParaLinha(cabecalhoFinal.categorias, ABAS.categorias.colunas, categoria),
    )
    await googleFetch<void>(
      `${SHEETS_BASE_URL}/${planilhaId}/values/${encodeURIComponent(rangeDe(ABAS.categorias.nome))}:append`,
      'Não foi possível semear as categorias padrão',
      {
        method: 'POST',
        query: { valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS' },
        body: { values: linhas },
      },
    )
  }

  await marcarSchemaVersion2(planilhaId)
}
