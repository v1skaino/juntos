import { formatarReais } from '@/shared/domain/contas/dinheiro'
import type { Centavos } from '@/shared/domain/contas/types'
import { Secao } from './secao'

export type PorCategoriaProps = {
  categorias: { categoriaId: string; nome: string; valor: Centavos }[]
  ordem: number
  /** Padrão "Por categoria". */
  titulo?: string
}

// Gastos do mês por categoria, do maior para o menor; a barra é a parte de
// cada uma no total do mês.
export function PorCategoria({ categorias, ordem, titulo = 'Por categoria' }: PorCategoriaProps) {
  if (categorias.length === 0) return null
  const total = categorias.reduce((soma, c) => soma + Math.max(0, c.valor), 0)
  return (
    <Secao titulo={titulo} ordem={ordem}>
      <ul>
        {categorias.map((c) => (
          <li key={c.categoriaId} className="mt-2">
            <div className="flex justify-between text-sm">
              <span>{c.nome}</span>
              <span>{formatarReais(c.valor)}</span>
            </div>
            <div aria-hidden className="bg-divisoria mt-1.5 h-1 overflow-hidden rounded">
              <i
                className="bg-forte block h-full"
                style={{ width: `${total > 0 ? (Math.max(0, c.valor) / total) * 100 : 0}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Secao>
  )
}
