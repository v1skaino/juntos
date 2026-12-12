import type { AppFile } from '@/shared/config/google/app-file'

export type SpreadsheetStatus = 'loading' | 'ready' | 'error'

export type SpreadsheetContextValue = {
  status: SpreadsheetStatus
  active: AppFile | null
  candidates: AppFile[]
  error: string | null
  select(file: AppFile): Promise<void>
  create(): Promise<void>
  refresh(): Promise<void>
}
