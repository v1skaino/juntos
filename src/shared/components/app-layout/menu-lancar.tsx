import { ArrowDown, ArrowUp, CreditCard, EqualApproximately, Repeat } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Folha } from '@/shared/components/contas/folha'
import { cn } from '@/shared/utils/cn'

type Opcao = {
  para: string
  titulo: string
  detalhe: string
  Icone: LucideIcon
  // fundo e cor do ícone (tokens do tema; entradas em verde "paga")
  cor: string
}

// Textos, ordem e cores do protótipo aprovado (`docs/prototipos/cadastro.html`).
const OPCOES: Opcao[] = [
  {
    para: '/lancar/conta',
    titulo: 'Conta ou compra',
    detalhe: 'à vista, parcelada ou assinatura',
    Icone: ArrowDown,
    cor: 'bg-onda-4 text-onda-1',
  },
  {
    para: '/lancar/entrada',
    titulo: 'Entrada',
    detalhe: 'salário, freela, reembolso',
    Icone: ArrowUp,
    cor: 'bg-paga/12 text-paga',
  },
  {
    para: '/lancar/recebimento',
    titulo: 'Recebimento fixo',
    detalhe: 'cliente que paga todo mês',
    Icone: Repeat,
    cor: 'bg-paga/12 text-paga',
  },
  {
    para: '/lancar/divida',
    titulo: 'Dívida sem data',
    detalhe: 'vai abatendo quando puder',
    Icone: EqualApproximately,
    cor: 'bg-divisoria text-forte',
  },
  {
    para: '/lancar/cartao',
    titulo: 'Cartão',
    detalhe: 'novo cartão de crédito',
    Icone: CreditCard,
    cor: 'bg-divisoria text-forte',
  },
]

export type MenuLancarProps = {
  aberto: boolean
  onFechar(): void
}

// Folha "O que você quer lançar?" aberta pelo "+" da barra de navegação: cada
// opção leva à tela de lançamento (`/lancar/*`) e fecha a folha. Esc e toque
// fora fecham (pela `Folha`). Embaixo sobra espaço para o "+" (que vira
// fechar) ficar por cima da folha, como no protótipo.
export function MenuLancar({ aberto, onFechar }: MenuLancarProps) {
  return (
    <Folha aberto={aberto} titulo="O que você quer lançar?" onFechar={onFechar}>
      <ul className="pb-[78px]">
        {OPCOES.map(({ para, titulo, detalhe, Icone, cor }, indice) => (
          <li key={para} className={cn(indice > 0 && 'border-divisoria border-t')}>
            <Link
              to={para}
              onClick={onFechar}
              className="text-forte flex min-h-11 items-center gap-3.5 px-1 py-3.5 text-base"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-10 flex-none items-center justify-center rounded-[14px]',
                  cor,
                )}
              >
                <Icone className="size-[18px]" strokeWidth={2} />
              </span>
              <span>
                <span className="block">{titulo}</span>{' '}
                <span className="text-texto-secundario block text-xs">{detalhe}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Folha>
  )
}
