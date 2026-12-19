import type { Centavos } from '@/shared/domain/contas/types'
import { formatarReais } from '@/shared/domain/contas/dinheiro'

export type ValorGrandeProps = {
  rotulo: string
  valor: Centavos
  /**
   * Mostra "+" na frente de valores positivos (ex.: "+ R$ 1.840,00" no
   * saldo do mês); negativos já saem com o sinal de menos via
   * `formatarReais`. Sem isso, mostra só o valor (ex.: um gasto do mês).
   */
  sinal?: boolean
}

// Valor em destaque nas ondas do topo das telas (ex.: "Saldo do mês",
// "Falta pagar"): rótulo pequeno em cima, valor grande embaixo, sempre via
// `formatarReais`.
export function ValorGrande({ rotulo, valor, sinal = false }: ValorGrandeProps) {
  const texto = sinal && valor > 0 ? `+ ${formatarReais(valor)}` : formatarReais(valor)

  return (
    <div className="flex flex-col gap-0.5 text-white">
      <span className="text-[13px] opacity-95">{rotulo}</span>
      <span className="text-[34px] leading-tight font-semibold tracking-tight">{texto}</span>
    </div>
  )
}
