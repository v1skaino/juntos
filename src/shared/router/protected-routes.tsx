import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AjustesPage } from '@/app/protected/ajustes/page'
import { ConvitePage } from '@/app/protected/convite/page'
import { PlanilhaPage } from '@/app/protected/planilha/page'
import { TestePage } from '@/app/protected/teste/page'
import { AppLayout } from '@/shared/components/app-layout/app-layout'
import { GlobalLoader } from '@/shared/components/global-loader/global-loader'
import { ContasProvider } from '@/shared/contexts/contas/contas-provider'
import { SpreadsheetProvider } from '@/shared/contexts/spreadsheet/spreadsheet-context'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'

// Rotas que usam os dados das contas: só existem com planilha ativa, e só
// elas carregam as contas (login, `/planilha` e `/convite` ficam de fora).
function ContasRoutes() {
  return (
    <ContasProvider>
      <Outlet />
    </ContasProvider>
  )
}

// Rotas dentro do `AppLayout` (mostra o `ReconnectBanner` no topo), já com a
// planilha ativa resolvida: sem planilha marcada, qualquer caminho cai em
// `/planilha`; com planilha ativa, `/planilha`, `/convite` e `/teste` ficam
// disponíveis e `/` (e qualquer caminho desconhecido) vai para `/teste`.
function ProtectedRoutesSwitch() {
  const { status, active } = useSpreadsheet()

  if (status === 'loading') {
    return <GlobalLoader />
  }

  const fallback = active ? '/teste' : '/planilha'

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/planilha" element={<PlanilhaPage />} />
        {active && (
          <>
            <Route path="/convite" element={<ConvitePage />} />
            <Route element={<ContasRoutes />}>
              <Route path="/teste" element={<TestePage />} />
              <Route path="/ajustes" element={<AjustesPage />} />
            </Route>
          </>
        )}
        <Route path="*" element={<Navigate to={fallback} replace />} />
      </Route>
    </Routes>
  )
}

// Rotas protegidas (sessão logada ou expirada): o `SpreadsheetProvider`
// carrega a planilha marcada ao montar e sempre que a sessão volta a
// `SignedIn`, e `ProtectedRoutesSwitch` decide quais rotas ficam acessíveis
// de acordo com o resultado.
function ProtectedRoutes() {
  return (
    <SpreadsheetProvider>
      <ProtectedRoutesSwitch />
    </SpreadsheetProvider>
  )
}

export { ProtectedRoutes }
