import { parseEnvironment } from '@/shared/config/environment/parse-environment'
import type { Environment as ParsedEnvironment } from '@/shared/config/environment/parse-environment'

export type Environment = ParsedEnvironment & {
  // Versão do `package.json`, injetada no build por `define` (ver
  // `vite.config.ts`) na constante global `__APP_VERSION__`.
  appVersion: string
}

// Único arquivo do app que lê `import.meta.env` e constantes injetadas pelo
// build (`__APP_VERSION__`) diretamente. Qualquer outro código que precise
// dessas informações deve importar `environment` a partir deste arquivo.
export const environment: Environment = {
  ...parseEnvironment({ ...import.meta.env }),
  appVersion: __APP_VERSION__,
}
