import { TEST_SHEET } from '@/shared/config/google/app-file'
import { googleFetch } from '@/shared/service/instance'

const SHEETS_BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets'

// Faixa fixa usada na planilha de teste de viabilidade (aba `teste`, colunas
// A a C); o `:` precisa ir codificado na URL (o `encodeURIComponent` não
// escapa o `!`, que fica como está).
const RANGE = `${TEST_SHEET}!A:C`
const ENCODED_RANGE = encodeURIComponent(RANGE)

type ValuesResponse = {
  values?: string[][]
}

export const sheetsService = {
  async renameFirstSheet(id: string, title: string): Promise<void> {
    await googleFetch<void>(
      `${SHEETS_BASE_URL}/${id}:batchUpdate`,
      'Não foi possível renomear a aba da planilha',
      {
        method: 'POST',
        body: {
          requests: [
            {
              updateSheetProperties: {
                properties: { sheetId: 0, title },
                fields: 'title',
              },
            },
          ],
        },
      },
    )
  },

  async appendRow(id: string, values: string[]): Promise<void> {
    await googleFetch<void>(
      `${SHEETS_BASE_URL}/${id}/values/${ENCODED_RANGE}:append`,
      'Não foi possível adicionar a linha na planilha',
      {
        method: 'POST',
        query: { valueInputOption: 'USER_ENTERED', insertDataOption: 'INSERT_ROWS' },
        body: { values: [values] },
      },
    )
  },

  async readRows(id: string): Promise<string[][]> {
    const response = await googleFetch<ValuesResponse>(
      `${SHEETS_BASE_URL}/${id}/values/${ENCODED_RANGE}`,
      'Não foi possível ler os dados da planilha',
    )

    return response.values ?? []
  },
}
