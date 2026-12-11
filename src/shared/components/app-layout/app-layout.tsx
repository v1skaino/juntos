import { NavLink, Outlet } from 'react-router-dom'
import { Button } from '@/shared/components/ui/button'
import { ReconnectBanner } from '@/shared/components/reconnect-banner/reconnect-banner'
import { useSession } from '@/shared/hooks/use-session'
import { cn } from '@/shared/utils/cn'

const NAV_LINKS = [
  { to: '/teste', label: 'Teste' },
  { to: '/convite', label: 'Convidar' },
  { to: '/planilha', label: 'Trocar planilha' },
]

// Layout das rotas protegidas: aviso de reconectar no topo, cabeçalho com o
// nome de quem está logado e navegação entre as telas (barra inferior fixa
// no celular, lateral a partir de `md:`).
function AppLayout() {
  const { user, signOut } = useSession()

  return (
    <div className="flex min-h-screen flex-col pb-16 md:flex-row md:pb-0">
      <ReconnectBanner />

      <header className="border-border flex items-center justify-between gap-2 border-b px-4 py-3 md:w-56 md:flex-col md:items-stretch md:gap-4 md:border-r md:border-b-0 md:py-6">
        <div className="flex min-w-0 flex-col">
          <span className="text-muted-foreground text-xs">Logado como</span>
          <span className="truncate text-sm font-medium">{user?.name}</span>
        </div>

        <nav
          aria-label="Navegação principal"
          className="bg-background border-border fixed inset-x-0 bottom-0 z-10 flex border-t md:static md:flex-1 md:flex-col md:gap-1 md:border-t-0 md:bg-transparent"
        >
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                cn(
                  'flex min-h-11 flex-1 items-center justify-center px-2 text-sm font-medium md:flex-none md:justify-start md:rounded-lg md:px-3',
                  isActive
                    ? 'text-foreground md:bg-muted'
                    : 'text-muted-foreground hover:text-foreground',
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <Button type="button" variant="outline" className="min-h-11" onClick={() => void signOut()}>
          Sair
        </Button>
      </header>

      <div className="flex-1">
        <Outlet />
      </div>
    </div>
  )
}

export { AppLayout }
