import type { Centavos } from '@/shared/domain/contas/types'
import { formatarReais } from '@/shared/domain/contas/dinheiro'

export type ValorGrandeProps = {
  rotulo: string
  valor: Centavos
}

// Valor em destaque nas ondas do topo das telas (ex.: "Saldo do mês",
// "Falta pagar"): rótulo pequeno em cima, valor grande embaixo, sempre via
// `formatarReais`.
export function ValorGrande({ rotulo, valor }: ValorGrandeProps) {
  return (
    <div className="flex flex-col gap-0.5 text-white">
      <span className="text-[13px] opacity-95">{rotulo}</span>
      <span className="text-[34px] leading-tight font-semibold tracking-tight">
        {formatarReais(valor)}
      </span>
    </div>
  )
}
