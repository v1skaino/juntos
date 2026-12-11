import { NavLink, Outlet } from 'react-router-dom'
import { ReconnectBanner } from '@/shared/components/reconnect-banner/reconnect-banner'
import { cn } from '@/shared/utils/cn'

const TAB_LINKS = [
  { to: '/teste', label: 'Contas' },
  { to: '/ajustes', label: 'Ajustes' },
]

// Layout das rotas protegidas: aviso de reconectar no topo, conteúdo da rota
// (fundo transparente, para a cena de ondas aparecer por baixo) e a barra de
// navegação inferior fixa, com a marca coral na aba ativa.
function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col pb-[66px]">
      <ReconnectBanner />

      <div className="flex-1">
        <Outlet />
      </div>

      <nav
        aria-label="Navegação principal"
        className="bg-card border-divisoria fixed inset-x-0 bottom-0 z-10 flex h-[66px] border-t"
      >
        {TAB_LINKS.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) =>
              cn(
                'flex min-h-11 flex-1 flex-col items-center justify-center gap-1 text-xs',
                isActive ? 'text-marinho font-medium' : 'text-muted-foreground',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-[22px] w-[22px] rounded-[7px]',
                    isActive ? 'bg-coral-1' : 'bg-divisoria',
                  )}
                />
                {link.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

export { AppLayout }
