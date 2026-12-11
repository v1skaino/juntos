import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PlanilhaPage } from '@/app/protected/planilha/page'
import type { AppFile } from '@/shared/config/google/app-file'
import type { SpreadsheetStatus } from '@/shared/contexts/spreadsheet/types'

const { useCena, usePlanilhaPage } = vi.hoisted(() => ({
  useCena: vi.fn(),
  usePlanilhaPage: vi.fn(),
}))

vi.mock('@/shared/hooks/use-cena', () => ({ useCena }))
vi.mock('@/app/protected/planilha/hook', () => ({ usePlanilhaPage }))

const handleCreate = vi.fn()
const handleOpenShared = vi.fn()
const handleSelect = vi.fn()
const handleRefresh = vi.fn()

type Overrides = Partial<ReturnType<typeof baseHook>>

function baseHook() {
  return {
    status: 'ready' as SpreadsheetStatus,
    contextError: null as string | null,
    candidates: [] as AppFile[],
    error: null as string | null,
    isRefused: false,
    isCreating: false,
    isOpeningShared: false,
    firstName: 'Lucas',
    handleCreate,
    handleOpenShared,
    handleSelect,
    handleRefresh,
  }
}

function mockHook(overrides: Overrides = {}) {
  usePlanilhaPage.mockReturnValue({ ...baseHook(), ...overrides })
}

const SUA_PLANILHA: AppFile = {
  id: 'file-sua',
  name: 'Junto$',
  ownedByMe: true,
  modifiedTime: '2026-01-01T00:00:00.000Z',
}

const PLANILHA_COMPARTILHADA: AppFile = {
  id: 'file-outra',
  name: 'Junto$',
  ownedByMe: false,
  modifiedTime: '2026-01-02T00:00:00.000Z',
}

describe('PlanilhaPage', () => {
  beforeEach(() => {
    useCena.mockReset()
    handleCreate.mockReset()
    handleOpenShared.mockReset()
    handleSelect.mockReset()
    handleRefresh.mockReset()
    mockHook()
  })

  it('declara a pose acesso', () => {
    render(<PlanilhaPage />)

    expect(useCena).toHaveBeenCalledWith('acesso')
  })

  it('mostra a saudação com o primeiro nome e os dois botões', () => {
    mockHook({ firstName: 'Lucas' })

    render(<PlanilhaPage />)

    expect(screen.getByText('Oi, Lucas.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Criar a nossa planilha' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Já recebi um convite' })).toBeInTheDocument()
  })

  it('ao criar mostra Criando a planilha… e esconde os botões', () => {
    mockHook({ isCreating: true })

    render(<PlanilhaPage />)

    expect(screen.getByText('Criando a planilha…')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Criar a nossa planilha' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Já recebi um convite' })).not.toBeInTheDocument()
  })

  it('ao criar anuncia Criando a planilha… para leitores de tela (role="status")', () => {
    mockHook({ isCreating: true })

    render(<PlanilhaPage />)

    expect(screen.getByRole('status')).toHaveTextContent('Criando a planilha…')
  })

  it('com várias planilhas mostra Qual planilha usar? com Sua e compartilhada', () => {
    mockHook({ candidates: [SUA_PLANILHA, PLANILHA_COMPARTILHADA] })

    render(<PlanilhaPage />)

    expect(screen.getByText('Qual planilha usar?')).toBeInTheDocument()
    expect(screen.getByText('Sua')).toBeInTheDocument()
    expect(screen.getByText('compartilhada')).toBeInTheDocument()
  })

  it('escolher uma planilha da lista chama handleSelect', () => {
    mockHook({ candidates: [SUA_PLANILHA] })

    render(<PlanilhaPage />)

    fireEvent.click(screen.getByText('Sua'))

    expect(handleSelect).toHaveBeenCalledWith(SUA_PLANILHA)
  })

  it('planilha recusada mostra o aviso em vinho e Escolher outra', () => {
    mockHook({
      error:
        'Essa planilha não foi criada pelo Junto$. Peça para quem te convidou compartilhar a planilha do app.',
      isRefused: true,
    })

    render(<PlanilhaPage />)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(
      'Essa planilha não foi criada pelo Junto$. Peça para quem te convidou compartilhar a planilha do app.',
    )
    expect(alert.className).toContain('text-vencida')

    const escolherOutra = screen.getByRole('button', { name: 'Escolher outra' })
    fireEvent.click(escolherOutra)
    expect(handleOpenShared).toHaveBeenCalled()
  })

  it('erro genérico ao criar ou abrir aparece perto dos botões (sem ser a recusa)', () => {
    mockHook({ error: 'Não foi possível criar a planilha', isRefused: false })

    render(<PlanilhaPage />)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Não foi possível criar a planilha')
    expect(screen.getByRole('button', { name: 'Criar a nossa planilha' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Já recebi um convite' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Escolher outra' })).not.toBeInTheDocument()
  })

  it('nome de planilha longo não estoura a linha (truncado)', () => {
    const planilhaComNomeLongo: AppFile = {
      ...SUA_PLANILHA,
      name: 'Um nome de planilha extremamente longo que não deveria quebrar o layout em telas estreitas',
    }
    mockHook({ candidates: [planilhaComNomeLongo] })

    render(<PlanilhaPage />)

    const nome = screen.getByText(new RegExp(planilhaComNomeLongo.name))
    expect(nome.className).toContain('truncate')
    expect(nome.className).toContain('min-w-0')
  })

  it('estados de erro de carga continuam com Tentar de novo', () => {
    mockHook({ status: 'error', contextError: 'Não foi possível carregar a planilha' })

    render(<PlanilhaPage />)

    expect(screen.getByText('Não foi possível carregar a planilha')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(handleRefresh).toHaveBeenCalled()
  })
})
