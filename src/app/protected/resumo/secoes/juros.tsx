import { formatarReais } from '@/shared/domain/contas/dinheiro'
import type { Centavos } from '@/shared/domain/contas/types'
import { Secao } from './secao'

export type JurosProps = { mes: Centavos; ano: Centavos; nomeDoAno: string; ordem: number }

// Juros pagos no mês e no ano ("quanto daria para economizar").
export function Juros({ mes, ano, nomeDoAno, ordem }: JurosProps) {
  return (
    <Secao titulo="Juros" ordem={ordem}>
      <div className="flex items-baseline gap-2">
        <span className="text-vencida text-2xl font-semibold">{formatarReais(mes)}</span>
        <span className="text-texto-secundario text-xs">no mês</span>
      </div>
      <div className="text-texto-secundario text-xs">
        {formatarReais(ano)} em {nomeDoAno}. Era o que dava para economizar.
      </div>
    </Secao>
  )
}
