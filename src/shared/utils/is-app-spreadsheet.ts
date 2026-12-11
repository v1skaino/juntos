import type { AppFile } from '@/shared/config/google/app-file'

// Um arquivo do Drive só conta como planilha do Junto$ quando tem a marca
// `appProperties.app === 'junto'` — o resto (nome, dono, etc.) não importa.
export function isAppSpreadsheet(file: AppFile): boolean {
  return file.appProperties?.app === 'junto'
}
