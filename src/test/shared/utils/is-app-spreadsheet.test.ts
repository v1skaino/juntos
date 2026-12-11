import { describe, expect, it } from 'vitest'
import type { AppFile } from '@/shared/config/google/app-file'
import { isAppSpreadsheet } from '@/shared/utils/is-app-spreadsheet'

function makeFile(appProperties?: Record<string, string>): AppFile {
  return {
    id: '1',
    name: 'arquivo',
    ownedByMe: true,
    modifiedTime: '2024-01-01T00:00:00Z',
    appProperties,
  }
}

describe('isAppSpreadsheet', () => {
  it('aceita só arquivos com app=junto', () => {
    expect(isAppSpreadsheet(makeFile())).toBe(false)
    expect(isAppSpreadsheet(makeFile({ app: 'outro' }))).toBe(false)
    expect(isAppSpreadsheet(makeFile({ app: 'junto' }))).toBe(true)
  })
})
