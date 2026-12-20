import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ContasContext, type ContasContextValue } from '@/shared/contexts/contas/context'
import { SessionContext } from '@/shared/contexts/session/context'
import { SessionStatus, type SessionContextValue } from '@/shared/contexts/session/types'
import { SpreadsheetContext } from '@/shared/contexts/spreadsheet/context'
import type { SpreadsheetContextValue } from '@/shared/contexts/spreadsheet/types'
import type { DadosContas } from '@/shared/domain/contas/types'
import { useCasal } from '@/shared/hooks/use-casal'
import { driveService } from '@/shared/service/drive/service'
import { dadosVazios, umaConta, umaPessoa } from '@/test/shared/domain/contas/dados-de-teste'

function Casal() {
  const casal = useCasal()
  return <p>{casal.map((m) => `${m.nome}<${m.email}>`).join(' | ')}</p>
}

function montar(opcoes: { dados?: Partial<DadosContas>; nome?: string; planilha?: string }) {
  const sessao = {
    status: SessionStatus.SignedIn,
    user: { email: 'lucas@x.com', name: opcoes.nome ?? 'lucas@x.com' },
  } as SessionContextValue
  const contas = { dados: dadosVazios(opcoes.dados) } as ContasContextValue
  const planilha = opcoes.planilha
    ? ({ active: { id: opcoes.planilha } } as SpreadsheetContextValue)
    : null

  return render(
    <SessionContext.Provider value={sessao}>
      <SpreadsheetContext.Provider value={planilha}>
        <ContasContext.Provider value={contas}>
          <Casal />
        </ContasContext.Provider>
      </SpreadsheetContext.Provider>
    </SessionContext.Provider>,
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useCasal', () => {
  it('antes do convite, só quem está usando (nome do começo do e-mail)', () => {
    montar({})
    expect(screen.getByText('Lucas<lucas@x.com>')).toBeInTheDocument()
  })

  it('usa o primeiro nome da sessão e acha o outro nos dados (sem pegar pessoa de fora)', () => {
    montar({
      nome: 'Lucas Viscaino',
      dados: {
        pessoas: [umaPessoa({ id: 'mae' })],
        contas: [umaConta({ dono: 'yasmin.s@x.com', emprestadoPara: 'mae' })],
      },
    })
    expect(screen.getByText('Lucas<lucas@x.com> | Yasmin<yasmin.s@x.com>')).toBeInTheDocument()
  })

  it('com planilha ativa, usa os nomes da lista de acesso do Drive', async () => {
    vi.spyOn(driveService, 'listPeople').mockResolvedValue([
      { email: 'lucas@x.com', name: 'Lucas Viscaino', role: 'owner' },
      { email: 'yas@x.com', name: 'Yasmin Souza', role: 'writer' },
    ])
    montar({ planilha: 'planilha-casal' })

    expect(await screen.findByText('Lucas<lucas@x.com> | Yasmin<yas@x.com>')).toBeInTheDocument()
  })
})
