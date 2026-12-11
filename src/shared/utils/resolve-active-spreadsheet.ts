import type { AppFile } from '@/shared/config/google/app-file'

export type ActiveSpreadsheetResolution =
  { kind: 'none' } | { kind: 'single'; file: AppFile } | { kind: 'choose'; files: AppFile[] }

// Decide qual planilha usar entre as marcadas encontradas no Drive: sem
// nenhuma, não há o que escolher; com uma só, ela já é a ativa; com mais de
// uma, usa a lembrada (se ainda estiver na lista) e, senão, pede para
// escolher.
export function resolveActiveSpreadsheet(
  files: AppFile[],
  rememberedId: string | null,
): ActiveSpreadsheetResolution {
  if (files.length === 0) {
    return { kind: 'none' }
  }

  if (rememberedId) {
    const remembered = files.find((file) => file.id === rememberedId)
    if (remembered) {
      return { kind: 'single', file: remembered }
    }
  }

  if (files.length === 1) {
    return { kind: 'single', file: files[0] }
  }

  return { kind: 'choose', files }
}
