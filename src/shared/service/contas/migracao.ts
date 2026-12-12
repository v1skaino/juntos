import type { Categoria, DadosContas } from '@/shared/domain/contas/types'
import { ABAS, CHAVES_ABAS } from '@/shared/service/contas/abas'
import { contasService } from '@/shared/service/contas/service'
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
  agora: string,
  criadoPor: string,
): Categoria {
  const fixa = FIXA_POR_NOME[nome]
  return {
    id: crypto.randomUUID(),
    nome,
    tipo,
    escondida: false,
    ...(fixa ? { fixa } : {}),
    criadoEm: agora,
    criadoPor,
  }
}

function categoriasPadrao(agora: string, criadoPor: string): Categoria[] {
  return [
    ...CATEGORIAS_GASTO.map((nome) => criarCategoria(nome, 'gasto', agora, criadoPor)),
    ...CATEGORIAS_ENTRADA.map((nome) => criarCategoria(nome, 'entrada', agora, criadoPor)),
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

async function escreverCabecalhos(
  planilhaId: string,
  chaves: (keyof DadosContas)[],
  agora: string,
): Promise<void> {
  const data = chaves.map((chave) => {
    const definicao = ABAS[chave]
    if (chave === 'config') {
      return { range: definicao.nome, values: [definicao.colunas, [0, agora.slice(0, 10)]] }
    }
    return { range: definicao.nome, values: [definicao.colunas] }
  })

  await googleFetch<void>(
    `${SHEETS_BASE_URL}/${planilhaId}/values:batchUpdate`,
    'Não foi possível escrever o cabeçalho das abas novas',
    {
      method: 'POST',
      body: { valueInputOption: 'RAW', data },
    },
  )
}

async function marcarSchemaVersion2(planilhaId: string): Promise<void> {
  await googleFetch<void>(
    `${DRIVE_FILES_URL}/${planilhaId}`,
    'Não foi possível atualizar a versão da planilha no Drive',
    {
      method: 'PATCH',
      body: { appProperties: { schemaVersion: '2' } },
    },
  )
}

// Migração da planilha v1 (só a aba `teste`) para a v2 (regras + eventos).
// Idempotente: só cria as abas que faltam e só semeia `config`/`categorias`
// quando essas abas são criadas agora (rodar de novo não duplica nada);
// sempre sobe `schemaVersion` para `'2'` no Drive, mesmo sem nada para
// migrar (cobre o caso de uma tentativa anterior que criou as abas mas
// falhou antes do PATCH).
export async function migrarParaV2(
  planilhaId: string,
  agora: string,
  criadoPor: string,
): Promise<void> {
  const titulosExistentes = await listarAbasExistentes(planilhaId)
  const abasFaltando = CHAVES_ABAS.filter((chave) => !titulosExistentes.includes(ABAS[chave].nome))

  if (abasFaltando.length > 0) {
    await criarAbas(planilhaId, abasFaltando)
    await escreverCabecalhos(planilhaId, abasFaltando, agora)

    if (abasFaltando.includes('categorias')) {
      await contasService.inserir(planilhaId, 'categorias', categoriasPadrao(agora, criadoPor))
    }
  }

  await marcarSchemaVersion2(planilhaId)
}
