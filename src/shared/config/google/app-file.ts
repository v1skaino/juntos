// Marca gravada em `appProperties` nos arquivos do Drive criados pelo
// Junto$: é o que permite encontrá-los de novo depois (inclusive em outra
// conta, depois que o Google Picker dá acesso ao arquivo).
export const APP_MARK = { app: 'junto', schemaVersion: '1' } as const

export const SPREADSHEET_NAME = 'Junto$'

export const TEST_SHEET = 'teste'

export type AppFile = {
  id: string
  name: string
  ownedByMe: boolean
  modifiedTime: string
  appProperties?: Record<string, string>
}
