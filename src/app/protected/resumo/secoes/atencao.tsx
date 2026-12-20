import { Link } from 'react-router-dom'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import { cn } from '@/shared/utils/cn'
import type { LinhaAtencao } from '../hook'
import { Secao } from './secao'

function Conteudo({ item }: { item: LinhaAtencao }) {
  return (
    <>
      <span
        aria-hidden
        className={cn('size-2 flex-none rounded-full', item.atrasado ? 'bg-vencida' : 'bg-onda-1')}
      />
      <div className="min-w-0 flex-1">
        <div>{item.titulo}</div>
        {item.detalhe && <div className="text-texto-secundario text-xs">{item.detalhe}</div>}
      </div>
      {item.valor !== undefined && (
        <div className={item.atrasado ? 'text-vencida' : 'text-forte'}>
          {formatarReais(item.valor)}
        </div>
      )}
    </>
  )
}

export type AtencaoProps = { itens: LinhaAtencao[]; ordem: number }

// "Precisa de atenção": vencidas e atrasadas em vinho; lembretes (fatura a
// vencer, DASN, contas acima da média) com o ponto na cor do tema. Item com
// `link` é tocável e leva à tela que resolve (fatura, conta, aba Entradas,
// dívida, empresa).
export function Atencao({ itens, ordem }: AtencaoProps) {
  if (itens.length === 0) return null
  return (
    <Secao titulo="Precisa de atenção" ordem={ordem}>
      <ul>
        {itens.map((item) => {
          const linha = 'flex items-center gap-2.5 py-2 text-[15px]'
          return (
            <li key={item.chave}>
              {item.link ? (
                <Link to={item.link} className={cn(linha, 'min-h-11')}>
                  <Conteudo item={item} />
                </Link>
              ) : (
                <div className={linha}>
                  <Conteudo item={item} />
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </Secao>
  )
}
