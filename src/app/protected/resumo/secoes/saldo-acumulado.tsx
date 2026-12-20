import { formatarReais } from '@/shared/domain/contas/dinheiro'
import type { Centavos, Mes } from '@/shared/domain/contas/types'
import { cn } from '@/shared/utils/cn'
import { Secao } from './secao'

const MESES_CURTOS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
]

export type SaldoAcumuladoProps = {
  valor: Centavos
  historico: { mes: Mes; saldoMes: Centavos }[]
  ordem: number
}

// Saldo acumulado (só na visão Casal) e as barras do saldo de cada um dos
// últimos meses: verde quando sobrou, vinho quando faltou; a altura é
// proporcional ao maior saldo (em módulo) do período.
export function SaldoAcumulado({ valor, historico, ordem }: SaldoAcumuladoProps) {
  const maior = Math.max(0, ...historico.map((h) => Math.abs(h.saldoMes)))
  return (
    <Secao titulo="Saldo acumulado" aDireita={formatarReais(valor)} ordem={ordem}>
      <ul className="mt-2 flex h-20 items-end gap-3">
        {historico.map(({ mes, saldoMes }) => {
          const nome = MESES_CURTOS[Number(mes.slice(5, 7)) - 1]
          const altura = maior > 0 ? Math.round((Math.abs(saldoMes) / maior) * 100) : 0
          return (
            <li
              key={mes}
              aria-label={`${nome}: ${formatarReais(saldoMes)}`}
              className="flex h-full flex-1 flex-col items-center justify-end"
            >
              <span className="flex w-full flex-1 items-end">
                <i
                  data-sinal={saldoMes < 0 ? 'negativo' : 'positivo'}
                  className={cn('block w-full rounded-md', saldoMes < 0 ? 'bg-vencida' : 'bg-paga')}
                  style={{ height: `${altura}%` }}
                />
              </span>
              <span aria-hidden className="text-texto-secundario mt-1 text-[10px]">
                {nome}
              </span>
            </li>
          )
        })}
      </ul>
    </Secao>
  )
}
