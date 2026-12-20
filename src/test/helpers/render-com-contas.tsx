import { render, type RenderResult } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { AvisoDesfazerProvider } from '@/shared/components/contas/aviso-desfazer'
import {
  ContasContext,
  type AcoesContas,
  type ContasContextValue,
} from '@/shared/contexts/contas/context'
import { SessionContext } from '@/shared/contexts/session/context'
import { SessionStatus } from '@/shared/contexts/session/types'
import type { SessionContextValue } from '@/shared/contexts/session/types'
import type { DadosContas } from '@/shared/domain/contas/types'
import { dadosVazios } from '@/test/shared/domain/contas/dados-de-teste'

export type OpcoesRenderComContas = {
  dados?: Partial<DadosContas>
  acoes?: Partial<AcoesContas>
  email?: string
  rota?: string
}

// Todas as ações resolvidas por padrão: cada teste de tela sobrescreve só a
// que precisa (via `acoes`) para simular sucesso específico ou rejeitar.
function acoesPadrao(): AcoesContas {
  const resolvida = () => vi.fn().mockResolvedValue(undefined)
  return {
    salvarCartao: resolvida(),
    salvarConta: resolvida(),
    apagarConta: resolvida(),
    pagarParcela: resolvida(),
    pagarFatura: resolvida(),
    ajustarFatura: resolvida(),
    pagarComCartao: resolvida(),
    desmarcarPagamento: resolvida(),
    salvarEntrada: resolvida(),
    salvarRecebimento: resolvida(),
    pausarRecebimento: resolvida(),
    retomarRecebimento: resolvida(),
    receber: resolvida(),
    salvarMovimentoDivida: resolvida(),
    devolucao: resolvida(),
    salvarPessoa: resolvida(),
    salvarCategoria: resolvida(),
    salvarEmpresa: resolvida(),
    marcarDasn: resolvida(),
    salvarConfig: resolvida(),
    salvarTema: resolvida(),
  } as unknown as AcoesContas
}

// Monta `ContasContext` (com `status: 'ready'`) + a sessão (logada com
// `email`) + o router (na `rota` pedida) + o `AvisoDesfazerProvider` (igual
// a `ContasRoutes` de verdade), para os testes de tela não precisarem
// repetir esse arranjo nem montar seu próprio wrapper para chamar
// `useAvisoDesfazer()`. `dados` e `acoes` sobrescrevem só o que o teste
// indicar; o resto vem dos padrões vazios.
export function renderComContas(
  ui: ReactElement,
  opcoes: OpcoesRenderComContas = {},
): RenderResult {
  const { dados, acoes, email = 'lucas@x.com', rota = '/' } = opcoes

  const valorSessao: SessionContextValue = {
    status: SessionStatus.SignedIn,
    user: { email, name: email },
    signIn: vi.fn(),
    reconnect: vi.fn(),
    signOut: vi.fn(),
    getAccessToken: () => 'token-de-teste',
    redirectError: null,
  }

  const valorContas: ContasContextValue = {
    status: 'ready',
    dados: dadosVazios(dados),
    error: null,
    recarregar: vi.fn().mockResolvedValue(undefined),
    acoes: { ...acoesPadrao(), ...acoes },
    desfazer: vi.fn().mockResolvedValue(undefined),
  }

  return render(
    <MemoryRouter initialEntries={[rota]}>
      <SessionContext.Provider value={valorSessao}>
        <ContasContext.Provider value={valorContas}>
          <AvisoDesfazerProvider>{ui}</AvisoDesfazerProvider>
        </ContasContext.Provider>
      </SessionContext.Provider>
    </MemoryRouter>,
  )
}
