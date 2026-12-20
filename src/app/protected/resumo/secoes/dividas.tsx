import { Link } from 'react-router-dom'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import { cn } from '@/shared/utils/cn'
import type { DividasDoResumo, TotaisDivida } from '../hook'
import { Secao } from './secao'

function Linha({ titulo, totais }: { titulo: string; totais: TotaisDivida }) {
  if (totais.total <= 0) return null
  return (
    <li>
      <Link to="/contas?aba=dividas" className="block min-h-11 py-2">
        <div className="flex justify-between gap-2 text-[15px]">
          <span>{titulo}</span>
          <span>{formatarReais(totais.total)} no total</span>
        </div>
        <div
          className={cn(
            'text-right text-xs',
            totais.atrasado > 0 ? 'text-vencida' : 'text-texto-secundario',
          )}
        >
          {formatarReais(totais.esteMes)} este mês
        </div>
      </Link>
    </li>
  )
}

export type DividasProps = { dividas: DividasDoResumo; ordem: number }

// "Vocês devem" e "Devem pra vocês": a parte com data no mês e tudo que
// falta; com devolução atrasada, a linha do mês fica em vinho. Tocar leva à
// aba Dívidas.
export function Dividas({ dividas, ordem }: DividasProps) {
  const { vocesDevem, devemPraVoces } = dividas
  if (vocesDevem.total <= 0 && devemPraVoces.total <= 0) return null
  return (
    <Secao titulo="Dívidas" ordem={ordem}>
      <ul>
        <Linha titulo="Vocês devem" totais={vocesDevem} />
        <Linha titulo="Devem pra vocês" totais={devemPraVoces} />
      </ul>
    </Secao>
  )
}
