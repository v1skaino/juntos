import type { Data } from '@/shared/domain/contas/types'

function pad(numero: number): string {
  return String(numero).padStart(2, '0')
}

// "Hoje" em data local (nunca UTC): usa os getters locais do `Date`, nunca
// `toISOString().slice(...)` (que reflete UTC e pode estar um dia adiantado
// ou atrasado em relação ao horário local do casal).
export function hojeLocal(): Data {
  const agora = new Date()
  return `${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}`
}
