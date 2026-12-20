import { useCallback, useState, type CSSProperties } from 'react'
import { CreditCard, LayoutDashboard, Plus, Receipt, Settings } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { cn } from '@/shared/utils/cn'
import { MenuLancar } from './menu-lancar'

type Aba = {
  para: string
  rotulo: string
  Icone: LucideIcon
  /** Outras rotas (e as de dentro delas) que também marcam a aba. */
  tambem?: string[]
}

const ABAS_ESQUERDA: Aba[] = [
  { para: '/resumo', rotulo: 'Resumo', Icone: LayoutDashboard },
  { para: '/contas', rotulo: 'Contas', Icone: Receipt, tambem: ['/dividas'] },
]

const ABAS_DIREITA: Aba[] = [
  { para: '/cartoes', rotulo: 'Cartões', Icone: CreditCard },
  { para: '/ajustes', rotulo: 'Ajustes', Icone: Settings },
]

// Desenho da barra do protótipo aprovado (`docs/prototipos/resumo.html`),
// no sistema 380 × 90: topo reto com cantos arredondados e o recorte curvo no
// centro, onde o "+" se encaixa.
const CONTORNO =
  'M0 26 Q0 14 14 14 H140 C158 14 162 26 168 36 C176 52 204 52 212 36 C218 26 222 14 240 14 H366 Q380 14 380 26'
const FORMA = `${CONTORNO} V90 H0Z`

const SOMBRA_BARRA: CSSProperties = {
  filter: 'drop-shadow(0 -2px 6px color-mix(in srgb, var(--color-forte) 5%, transparent))',
}
const SOMBRA_MAIS: CSSProperties = {
  boxShadow: '0 6px 14px color-mix(in srgb, var(--color-onda-1) 35%, transparent)',
}

function dentroDe(pathname: string, rota: string): boolean {
  return pathname === rota || pathname.startsWith(`${rota}/`)
}

function LinkDaAba({ para, rotulo, Icone, tambem = [] }: Aba) {
  const { pathname } = useLocation()
  const ativa = [para, ...tambem].some((rota) => dentroDe(pathname, rota))
  return (
    <Link
      to={para}
      aria-current={ativa ? 'page' : undefined}
      className={cn(
        // `relative`: fica por cima do desenho da barra (que é `absolute`)
        'relative flex min-h-11 w-[60px] flex-col items-center justify-end gap-1 text-xs',
        ativa ? 'text-forte font-medium' : 'text-texto-secundario',
      )}
    >
      <Icone aria-hidden="true" className="size-[22px]" strokeWidth={1.8} />
      {rotulo}
    </Link>
  )
}

// Barra de navegação fixa no rodapé das telas das contas: Resumo e Contas à
// esquerda, o "+" redondo no recorte do centro e Cartões e Ajustes à
// direita. O "+" abre o `MenuLancar`; aberto, a barra fica atrás do
// escurecido e o "+" girado que vira "Fechar" é desenhado pelo próprio menu,
// no mesmo lugar, dentro do diálogo (este aqui se esconde até o menu
// fechar, e então recebe o foco de volta). O menu fecha sozinho quando a
// rota muda. Some nas telas de lançamento (`/lancar/*`). Deixa um espaço do
// tamanho dela no fim da página, para o conteúdo não ficar escondido atrás.
export function BarraNavegacao() {
  const { pathname } = useLocation()
  const [menuAberto, setMenuAberto] = useState(false)
  const fecharMenu = useCallback(() => setMenuAberto(false), [])

  // Mudou de rota (por um link, pelo voltar do navegador...): fecha o menu já
  // neste render (padrão do React para estado que depende de outro valor).
  const [rotaVista, setRotaVista] = useState(pathname)
  if (rotaVista !== pathname) {
    setRotaVista(pathname)
    if (menuAberto) setMenuAberto(false)
  }

  if (pathname.startsWith('/lancar/')) {
    return null
  }

  return (
    <>
      <div aria-hidden="true" className="h-[calc(90px+env(safe-area-inset-bottom))]" />

      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[480px]"
      >
        <div className="relative flex h-[90px] items-end justify-around pb-2.5">
          <svg
            aria-hidden="true"
            viewBox="0 0 380 90"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            style={SOMBRA_BARRA}
          >
            <path d={FORMA} className="fill-white" />
            <path d={CONTORNO} fill="none" className="stroke-divisoria" />
          </svg>

          {ABAS_ESQUERDA.map((aba) => (
            <LinkDaAba key={aba.para} {...aba} />
          ))}

          {/* lugar do "+" no meio; ele mesmo fica solto, por cima do recorte */}
          <span aria-hidden="true" className="w-16" />
          <button
            type="button"
            aria-label="Lançar"
            aria-expanded={menuAberto}
            aria-hidden={menuAberto || undefined}
            tabIndex={menuAberto ? -1 : undefined}
            onClick={() => setMenuAberto(true)}
            style={SOMBRA_MAIS}
            className={cn(
              'bg-onda-1 absolute top-[-8px] left-1/2 -ml-[30px] flex size-[60px] items-center justify-center rounded-full text-white',
              menuAberto && 'invisible',
            )}
          >
            <Plus aria-hidden="true" className="size-[30px]" strokeWidth={2} />
          </button>

          {ABAS_DIREITA.map((aba) => (
            <LinkDaAba key={aba.para} {...aba} />
          ))}
        </div>
        <div className="h-[env(safe-area-inset-bottom)] bg-white" />
      </nav>

      <MenuLancar aberto={menuAberto} onFechar={fecharMenu} />
    </>
  )
}
