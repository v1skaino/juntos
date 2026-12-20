import { Navigate, Route, Routes } from 'react-router-dom'
import { AparenciaPage } from '@/app/protected/ajustes/aparencia/page'
import { CategoriasPage } from '@/app/protected/ajustes/categorias/page'
import { EmpresaPage } from '@/app/protected/ajustes/empresa/page'
import { InicioPage } from '@/app/protected/ajustes/inicio/page'
import { AjustesPage } from '@/app/protected/ajustes/page'
import { PessoasPage } from '@/app/protected/ajustes/pessoas/page'
import { FaturaPage } from '@/app/protected/cartoes/fatura/page'
import { CartoesPage } from '@/app/protected/cartoes/page'
import { DetalheContaPage } from '@/app/protected/contas/detalhe/page'
import { ContasPage } from '@/app/protected/contas/page'
import { ConvitePage } from '@/app/protected/convite/page'
import { LancarEntradaPage } from '@/app/protected/lancar/entrada/page'
import { LancarRecebimentoPage } from '@/app/protected/lancar/recebimento/page'
import { AbaterPage } from '@/app/protected/dividas/abater'
import { DividaPage } from '@/app/protected/dividas/page'
import { NovaDividaPage } from '@/app/protected/lancar/divida/page'
import { LancarCartaoPage } from '@/app/protected/lancar/cartao/page'
import { LancarContaPage } from '@/app/protected/lancar/conta/page'
import { PlanilhaPage } from '@/app/protected/planilha/page'
import { ResumoPage } from '@/app/protected/resumo/page'
import { AppLayout } from '@/shared/components/app-layout/app-layout'
import { BarraNavegacao } from '@/shared/components/app-layout/barra-navegacao'
import { EstadoDasContas } from '@/shared/components/app-layout/estado-das-contas'
import { TransicaoDeTela } from '@/shared/components/app-layout/transicao-de-tela'
import { AvisoDesfazerProvider } from '@/shared/components/contas/aviso-desfazer'
import { GlobalLoader } from '@/shared/components/global-loader/global-loader'
import { ContasProvider } from '@/shared/contexts/contas/contas-provider'
import { SpreadsheetProvider } from '@/shared/contexts/spreadsheet/spreadsheet-context'
import { TemaProvider } from '@/shared/contexts/tema/tema-provider'
import { useSpreadsheet } from '@/shared/hooks/use-spreadsheet'

// Rotas que usam os dados das contas: só existem com planilha ativa, e só
// elas carregam as contas (login, `/planilha` e `/convite` ficam de fora).
// O tema de cor da pessoa (`TemaProvider`) também só vale aqui: fora delas
// fica o Coral. Enquanto as contas carregam (ou se a leitura falhar) o
// `EstadoDasContas` segura a tela; prontas, vêm a tela da rota (com a
// transição animada), a barra de navegação com o "+" e o aviso "Desfazer"
// das exclusões.
function ContasRoutes() {
  return (
    <ContasProvider>
      <TemaProvider>
        <EstadoDasContas>
          <AvisoDesfazerProvider>
            <TransicaoDeTela />
            <BarraNavegacao />
          </AvisoDesfazerProvider>
        </EstadoDasContas>
      </TemaProvider>
    </ContasProvider>
  )
}

// Rotas dentro do `AppLayout` (mostra o `ReconnectBanner` no topo), já com a
// planilha ativa resolvida: sem planilha marcada, qualquer caminho cai em
// `/planilha`; com planilha ativa, `/planilha`, `/convite` e as telas das
// contas ficam disponíveis e `/` (e qualquer caminho desconhecido) vai para
// `/resumo`. Cada tela nova registra a sua rota dentro de `ContasRoutes`.
// Com planilha ativa o "qualquer caminho" fica DENTRO de `ContasRoutes`: ir
// para uma rota que ainda não existe (ex.: `/lancar/*` antes da tela dela) e
// voltar ao Resumo não desmonta o `ContasProvider` (não relê a planilha).
function ProtectedRoutesSwitch() {
  const { status, active } = useSpreadsheet()

  if (status === 'loading') {
    return <GlobalLoader />
  }

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/planilha" element={<PlanilhaPage />} />
        {active && (
          <>
            <Route path="/convite" element={<ConvitePage />} />
            <Route element={<ContasRoutes />}>
              <Route path="/resumo" element={<ResumoPage />} />
              <Route path="/contas" element={<ContasPage />} />
              <Route path="/contas/:contaId" element={<DetalheContaPage />} />
              <Route path="/cartoes" element={<CartoesPage />} />
              <Route path="/cartoes/:cartaoId/:mes" element={<FaturaPage />} />
              <Route path="/ajustes" element={<AjustesPage />} />
              <Route path="/ajustes/aparencia" element={<AparenciaPage />} />
              <Route path="/lancar/entrada" element={<LancarEntradaPage />} />
              <Route path="/lancar/recebimento" element={<LancarRecebimentoPage />} />
              <Route path="/dividas/:chave" element={<DividaPage />} />
              <Route path="/dividas/:chave/abater" element={<AbaterPage />} />
              <Route path="/lancar/divida" element={<NovaDividaPage />} />
              <Route path="/ajustes/pessoas" element={<PessoasPage />} />
              <Route path="/ajustes/empresa" element={<EmpresaPage />} />
              <Route path="/ajustes/categorias" element={<CategoriasPage />} />
              <Route path="/ajustes/inicio" element={<InicioPage />} />
              <Route path="/lancar/conta" element={<LancarContaPage />} />
              <Route path="/lancar/cartao" element={<LancarCartaoPage />} />
              <Route path="*" element={<Navigate to="/resumo" replace />} />
            </Route>
          </>
        )}
        {!active && <Route path="*" element={<Navigate to="/planilha" replace />} />}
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
