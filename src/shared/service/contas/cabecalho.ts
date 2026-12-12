import type { DadosContas } from '@/shared/domain/contas/types'
import { ABAS, nomesColunas } from '@/shared/service/contas/abas'
import { colunaLetra, rangeDe } from '@/shared/service/contas/range'
import { googleFetch } from '@/shared/service/instance'

const SHEETS_BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets'

type ValuesResponse = { values?: unknown[][] }

// Lê só a 1ª linha (cabeçalho) de uma aba; `[]` se a aba ainda não tem nada
// gravado.
export async function lerCabecalho(planilhaId: string, nome: string): Promise<string[]> {
  const resposta = await googleFetch<ValuesResponse>(
    `${SHEETS_BASE_URL}/${planilhaId}/values/${encodeURIComponent(rangeDe(nome, '1:1'))}`,
    `Não foi possível ler o cabeçalho da aba "${nome}"`,
    { query: { valueRenderOption: 'UNFORMATTED_VALUE' } },
  )
  return (resposta.values?.[0] ?? []).map((celula) => String(celula))
}

// Lê a aba inteira já separada em cabeçalho + linhas de dados.
export async function lerTabela(
  planilhaId: string,
  nome: string,
): Promise<{ header: string[]; linhas: unknown[][] }> {
  const resposta = await googleFetch<ValuesResponse>(
    `${SHEETS_BASE_URL}/${planilhaId}/values/${encodeURIComponent(rangeDe(nome))}`,
    `Não foi possível ler a aba "${nome}"`,
    { query: { valueRenderOption: 'UNFORMATTED_VALUE' } },
  )
  const linhas = resposta.values ?? []
  const [header, ...resto] = linhas
  return { header: (header ?? []).map((celula) => String(celula)), linhas: resto }
}

// Garante que a aba tenha, no mínimo, todas as colunas conhecidas hoje:
// aba sem cabeçalho ainda → escreve o cabeçalho completo; cabeçalho com
// colunas faltando → acrescenta só as que faltam, no fim (nunca reordena
// nem remove nada que já esteja lá — uma coluna extra, de uma versão futura
// ou já removida do código, continua intacta). Devolve o cabeçalho real
// resultante, usado por quem grava a linha (`inserir`/`atualizar`).
export async function garantirCabecalho(
  planilhaId: string,
  aba: keyof DadosContas,
): Promise<string[]> {
  const definicao = ABAS[aba]
  const colunasEsperadas = nomesColunas(definicao)
  const atual = await lerCabecalho(planilhaId, definicao.nome)

  if (atual.length === 0) {
    await escreverHeader(planilhaId, definicao.nome, 'A1', [colunasEsperadas])
    return colunasEsperadas
  }

  const faltando = colunasEsperadas.filter((nome) => !atual.includes(nome))
  if (faltando.length === 0) {
    return atual
  }

  const colunaInicial = colunaLetra(atual.length)
  await escreverHeader(planilhaId, definicao.nome, `${colunaInicial}1`, [faltando])
  return [...atual, ...faltando]
}

async function escreverHeader(
  planilhaId: string,
  nome: string,
  a1: string,
  values: unknown[][],
): Promise<void> {
  await googleFetch<void>(
    `${SHEETS_BASE_URL}/${planilhaId}/values/${encodeURIComponent(rangeDe(nome, a1))}`,
    `Não foi possível escrever o cabeçalho da aba "${nome}"`,
    {
      method: 'PUT',
      query: { valueInputOption: 'RAW' },
      body: { values },
    },
  )
}
