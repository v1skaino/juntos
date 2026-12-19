import { Link } from 'react-router-dom'
import { BarraDeLimite } from '@/shared/components/contas/barra-de-limite'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import type { FaturaDoMes } from '@/shared/domain/contas/faturas'
import { cn } from '@/shared/utils/cn'
import type { CartaoDoResumo } from '../hook'
import { Secao } from './secao'

function dia(data: string): number {
  return Number(data.slice(8, 10))
}

function situacao(fatura: FaturaDoMes): { texto: string; cor: string } {
  switch (fatura.status) {
    case 'aberta':
      return { texto: `aberta, fecha dia ${dia(fatura.fechamento)}`, cor: 'text-texto-secundario' }
    case 'fechada':
      return { texto: `fechada, vence dia ${dia(fatura.vencimento)}`, cor: 'text-texto-secundario' }
    case 'vencida':
      return { texto: 'vencida', cor: 'text-vencida' }
    case 'paga':
      return { texto: '✓ paga', cor: 'text-paga' }
  }
}

export type CartoesProps = { cartoes: CartaoDoResumo[]; ordem: number }

// Cada cartão com a situação da fatura do mês, o valor dela e o limite
// livre; tocar abre a fatura.
export function Cartoes({ cartoes, ordem }: CartoesProps) {
  if (cartoes.length === 0) return null
  return (
    <Secao titulo="Cartões" ordem={ordem}>
      <ul>
        {cartoes.map(({ cartao, nome, fatura, limite, link }) => {
          const { texto, cor } = situacao(fatura)
          return (
            <li key={cartao.id}>
              <Link to={link} className="block min-h-11 pt-2 pb-2.5">
                <div className="flex justify-between gap-2 text-[15px]">
                  <span>{nome}</span>
                  <span className={cn('text-xs', cor)}>{texto}</span>
                </div>
                <div className="text-texto-secundario my-1 flex justify-between gap-2 text-xs">
                  <span>Fatura {formatarReais(fatura.total)}</span>
                  <span>
                    {formatarReais(limite.disponivel)} livres de {formatarReais(limite.limite)}
                  </span>
                </div>
                <BarraDeLimite usado={limite.usado} limite={limite.limite} />
              </Link>
            </li>
          )
        })}
      </ul>
    </Secao>
  )
}
