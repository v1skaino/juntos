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
      { key: 'b@x.com', label: 'Yasmin', email: 'b@x.com', roleLabel: 'Pode editar' },
    ],
    driveUrl: 'https://docs.google.com/spreadsheets/d/sheet-1',
    appVersion: '1.2.3',
    installInfo: { kind: 'hidden' },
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
    // A segunda bolinha usa onda-2 (em outros temas onda-1 é igual a forte).
    expect(screen.getByText('L')).toHaveClass('bg-forte')
    expect(screen.getByText('Y')).toHaveClass('bg-onda-2')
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
    expect(screen.queryByText('Pode editar')).not.toBeInTheDocument()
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

  it('Minha empresa leva a /ajustes/empresa', () => {
    mockHook()
    renderPage()

    expect(screen.getByRole('link', { name: 'Minha empresa' })).toHaveAttribute(
      'href',
      '/ajustes/empresa',
    )
  })

  it('Categorias leva a /ajustes/categorias', () => {
    mockHook()
    renderPage()

    expect(screen.getByRole('link', { name: 'Categorias' })).toHaveAttribute(
      'href',
      '/ajustes/categorias',
    )
  })

  it('Início das contas leva a /ajustes/inicio', () => {
    mockHook()
    renderPage()

    expect(screen.getByRole('link', { name: 'Início das contas' })).toHaveAttribute(
      'href',
      '/ajustes/inicio',
    )
  })

  it('Pessoas leva a /ajustes/pessoas', () => {
    mockHook()
    renderPage()

    expect(screen.getByRole('link', { name: 'Pessoas' })).toHaveAttribute(
      'href',
      '/ajustes/pessoas',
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

  describe('instalar na tela de início', () => {
    it('instalado ou computador: a linha nem aparece', () => {
      mockHook({ installInfo: { kind: 'hidden' } })
      renderPage()

      expect(screen.queryByText('Instalar na tela de início')).not.toBeInTheDocument()
    })

    it('iPhone Safari: abre o painel com os passos do Safari', () => {
      mockHook({
        installInfo: {
          kind: 'steps',
          steps: [
            'Toque no ícone de compartilhar (o quadrado com a seta para cima) na barra do Safari.',
            'Role as opções e toque em "Adicionar à Tela de Início".',
            'Toque em "Adicionar" no canto superior direito.',
          ],
        },
        showInstallSteps: true,
      })
      renderPage()

      fireEvent.click(screen.getByRole('button', { name: 'Instalar na tela de início' }))

      expect(toggleInstallSteps).toHaveBeenCalledTimes(1)
      expect(screen.getByText(/Adicionar à Tela de Início/)).toBeInTheDocument()
      expect(screen.getByText(/barra do Safari/)).toBeInTheDocument()
    })

    it('iPhone com outro navegador: mostra os passos genéricos de iOS', () => {
      mockHook({
        installInfo: {
          kind: 'steps',
          steps: [
            'Toque no ícone de compartilhar ao lado da barra de endereço.',
            'Role as opções e toque em "Adicionar à Tela de Início".',
            'Toque em "Adicionar".',
          ],
        },
        showInstallSteps: true,
      })
      renderPage()

      expect(
        screen.getByText(/ícone de compartilhar ao lado da barra de endereço/),
      ).toBeInTheDocument()
    })

    it('Android sem o prompt: mostra os passos do Chrome', () => {
      mockHook({
        installInfo: {
          kind: 'steps',
          steps: [
            'Toque no menu ⋮ do Chrome, no canto superior direito.',
            'Toque em "Instalar app" (ou "Adicionar à tela inicial").',
            'Confirme em "Instalar".',
          ],
        },
        showInstallSteps: true,
      })
      renderPage()

      expect(screen.getByText(/menu ⋮ do Chrome/)).toBeInTheDocument()
    })

    it('Android com o prompt disponível: mostra o botão Instalar que chama prompt()', async () => {
      const install = vi.fn().mockResolvedValue(undefined)
      mockHook({ installInfo: { kind: 'button', install } })
      renderPage()

      expect(screen.getByText('Instalar na tela de início')).toBeInTheDocument()
      const botao = screen.getByRole('button', { name: 'Instalar' })

      fireEvent.click(botao)

      expect(install).toHaveBeenCalledTimes(1)
    })
  })
})
