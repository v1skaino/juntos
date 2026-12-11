import { parseEnvironment } from '@/shared/config/environment/parse-environment'
import type { Environment } from '@/shared/config/environment/parse-environment'

// Único arquivo do app que lê `import.meta.env` diretamente. Qualquer outro
// código que precise das variáveis de ambiente deve importar `environment`
// a partir deste arquivo.
export const environment: Environment = parseEnvironment({ ...import.meta.env })

export type { Environment }
