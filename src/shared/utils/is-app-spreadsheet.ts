import { APP_MARK } from '@/shared/config/google/app-file'
import type { AppFile } from '@/shared/config/google/app-file'

// Um arquivo do Drive só conta como planilha do Junto$ quando tem a marca
// `appProperties.app === APP_MARK.app` — o resto (nome, dono, etc.) não
// importa.
export function isAppSpreadsheet(file: AppFile): boolean {
  return file.appProperties?.app === APP_MARK.app
}
