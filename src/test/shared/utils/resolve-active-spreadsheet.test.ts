import { describe, expect, it } from 'vitest'
import type { AppFile } from '@/shared/config/google/app-file'
import { resolveActiveSpreadsheet } from '@/shared/utils/resolve-active-spreadsheet'

function makeFile(id: string): AppFile {
  return { id, name: id, ownedByMe: true, modifiedTime: '2024-01-01T00:00:00Z' }
}

describe('resolveActiveSpreadsheet', () => {
  it('devolve none sem arquivos', () => {
    expect(resolveActiveSpreadsheet([], null)).toEqual({ kind: 'none' })
  })

  it('devolve single com um arquivo', () => {
    const file = makeFile('1')

    expect(resolveActiveSpreadsheet([file], null)).toEqual({ kind: 'single', file })
  })

  it('devolve choose com dois arquivos', () => {
    const files = [makeFile('1'), makeFile('2')]

    expect(resolveActiveSpreadsheet(files, null)).toEqual({ kind: 'choose', files })
  })

  it('devolve single do lembrado quando ele está na lista', () => {
    const files = [makeFile('1'), makeFile('2')]

    expect(resolveActiveSpreadsheet(files, '2')).toEqual({ kind: 'single', file: files[1] })
  })

  it('ignora o id lembrado que não está mais na lista', () => {
    const files = [makeFile('1'), makeFile('2')]

    expect(resolveActiveSpreadsheet(files, '3')).toEqual({ kind: 'choose', files })
  })
})
