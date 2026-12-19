import type { Centavos } from '@/shared/domain/contas/types'

export type BarraDeLimiteProps = {
  usado: Centavos
  limite: Centavos
}

// Barra do limite do cartão: proporção usada (0–100 %), nunca estoura a
// barra mesmo com o limite passado, e limite 0 não quebra.
export function BarraDeLimite({ usado, limite }: BarraDeLimiteProps) {
  const porcentagem =
    limite > 0 ? Math.min(100, Math.max(0, Math.round((usado / limite) * 100))) : 0

  return (
    <div
      role="progressbar"
      aria-valuenow={porcentagem}
      aria-valuemin={0}
      aria-valuemax={100}
      className="bg-divisoria h-1.5 overflow-hidden rounded-full"
    >
      <div className="bg-onda-1 h-full rounded-full" style={{ width: `${porcentagem}%` }} />
    </div>
  )
}
