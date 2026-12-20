import { formatarReais } from '@/shared/domain/contas/dinheiro'
import { cn } from '@/shared/utils/cn'
import type { FatiaQuemGastou } from '../hook'
import { Secao } from './secao'

export type QuemGastouProps = { fatias: FatiaQuemGastou[]; ordem: number }

// Barra única dividida por dono (Lucas, Yasmin, junto$) e a legenda com o
// valor de cada um.
export function QuemGastou({ fatias, ordem }: QuemGastouProps) {
  const total = fatias.reduce((soma, f) => soma + Math.max(0, f.valor), 0)
  if (total <= 0) return null
  return (
    <Secao titulo="Quem gastou" ordem={ordem}>
      <div
        role="img"
        aria-label="Divisão dos gastos do mês"
        className="mt-1.5 flex h-2.5 overflow-hidden rounded-md"
      >
        {fatias.map((f) => (
          <i
            key={f.chave}
            data-dono={f.chave}
            className={cn('block', f.cor)}
            style={{ width: `${(Math.max(0, f.valor) / total) * 100}%` }}
          />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[13px]">
        {fatias.map((f) => (
          <li key={f.chave} className="flex items-center">
            <span aria-hidden className={cn('mr-1.5 inline-block size-2 rounded-full', f.cor)} />
            {f.nome} {formatarReais(f.valor)}
          </li>
        ))}
      </ul>
    </Secao>
  )
}
