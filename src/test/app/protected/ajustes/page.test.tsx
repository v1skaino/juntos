import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AjustesPage } from '@/app/protected/ajustes/page'
import { useAjustesPage } from '@/app/protected/ajustes/hook'

vi.mock('@/app/protected/ajustes/hook', () => ({
  useAjustesPage: vi.fn(),
}))

const handleSignOut = vi.fn()
const toggleInstallSteps = vi.fn()

function mockHook(overrides: Partial<ReturnType<typeof useAjustesPage>> = {}) {
  vi.mocked(useAjustesPage).mockReturnValue({
    selfInitial: 'L',
    otherInitial: 'Y',
    coupleName: 'Lucas e Yasmin',
    highlightInvite: false,
    accessList: [
      { key: 'a@x.com', label: 'Você', email: 'a@x.com', roleLabel: 'Dono' },
      { key: 'b@x.com', label: 'Yasmin', email: 'b@x.com', roleLabel: 'Editora' },
    ],
    driveUrl: 'https://docs.google.com/spreadsheets/d/sheet-1',
    appVersion: '1.2.3',
    showInstallSteps: false,
    toggleInstallSteps,
    handleSignOut,
    ...overrides,
  })
}

function renderPage() {
  return render(
    <MemoryRouter>
      <AjustesPage />
    </MemoryRouter>,
  )
}

describe('AjustesPage', () => {
  beforeEach(() => {
    handleSignOut.mockReset()
    toggleInstallSteps.mockReset()
  })

  it('mostra as iniciais e o nome de Lucas e Yasmin quando há duas pessoas', () => {
    mockHook()
    renderPage()

    expect(screen.getByText('L')).toBeInTheDocument()
    expect(screen.getByText('Y')).toBeInTheDocument()
    expect(screen.getByText('Lucas e Yasmin')).toBeInTheDocument()
  })

  it('com uma pessoa só mostra uma inicial e destaca Convidar', () => {
    mockHook({
      otherInitial: null,
      coupleName: 'Lucas',
      highlightInvite: true,
      accessList: [{ key: 'a@x.com', label: 'Você', email: 'a@x.com', roleLabel: 'Dono' }],
    })
    renderPage()

    expect(screen.getByText('L')).toBeInTheDocument()
    expect(screen.queryByText('Y')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Convidar' })).toHaveAttribute(
      'data-highlighted',
      'true',
    )
  })

  it('lista de acesso indisponível mostra só Você', () => {
    mockHook({
      otherInitial: null,
      accessList: [{ key: 'a@x.com', label: 'Você', email: 'a@x.com', roleLabel: 'Dono' }],
    })
    renderPage()

    expect(screen.getByText('Você')).toBeInTheDocument()
    expect(screen.queryByText('Yasmin')).not.toBeInTheDocument()
  })

  it('sem papel conhecido, omite o selo em vez de mostrar "undefined"', () => {
    mockHook({
      otherInitial: null,
      accessList: [{ key: 'a@x.com', label: 'Você', email: 'a@x.com', roleLabel: undefined }],
    })
    renderPage()

    expect(screen.getByText('Você')).toBeInTheDocument()
    expect(screen.queryByText('Dono')).not.toBeInTheDocument()
    expect(screen.queryByText('Editora')).not.toBeInTheDocument()
    expect(screen.queryByText('undefined')).not.toBeInTheDocument()
  })

  it('Abrir no Drive abre o link do Drive numa nova aba, com rel seguro', () => {
    mockHook()
    renderPage()

    const link = screen.getByRole('link', { name: 'Abrir no Drive' })
    expect(link).toHaveAttribute('href', 'https://docs.google.com/spreadsheets/d/sheet-1')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  it('Aparência leva a /ajustes/aparencia', () => {
    mockHook()
    renderPage()

    expect(screen.getByRole('link', { name: 'Aparência' })).toHaveAttribute(
      'href',
      '/ajustes/aparencia',
    )
  })

  it('Trocar planilha leva a /planilha', () => {
    mockHook()
    renderPage()

    expect(screen.getByRole('link', { name: 'Trocar planilha' })).toHaveAttribute(
      'href',
      '/planilha',
    )
  })

  it('Sair da conta chama handleSignOut', () => {
    mockHook()
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'Sair da conta' }))

    expect(handleSignOut).toHaveBeenCalledTimes(1)
  })

  it('mostra a versão do app', () => {
    mockHook()
    renderPage()

    expect(screen.getByText('Versão 1.2.3')).toBeInTheDocument()
  })

  it('Instalar na tela de início abre o painel com o passo a passo', () => {
    mockHook({ showInstallSteps: true })
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'Instalar na tela de início' }))

    expect(toggleInstallSteps).toHaveBeenCalledTimes(1)
    expect(screen.getByText(/Adicionar à Tela de Início/)).toBeInTheDocument()
  })
})
