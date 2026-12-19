import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AparenciaPage } from '@/app/protected/ajustes/aparencia/page'
import { TEMAS } from '@/shared/config/brand/temas'
import { ContasContext, type ContasContextValue } from '@/shared/contexts/contas/context'
import { SessionContext } from '@/shared/contexts/session/context'
import { SessionStatus, type SessionContextValue } from '@/shared/contexts/session/types'
import { TemaProvider } from '@/shared/contexts/tema/tema-provider'
import type { Tema } from '@/shared/domain/contas/types'
import { useCena } from '@/shared/hooks/use-cena'
import { dadosVazios } from '@/test/shared/domain/contas/dados-de-teste'

vi.mock('@/shared/hooks/use-cena', () => ({
  useCena: vi.fn(),
}))

const EMAIL = 'lucas@x.com'

const SESSAO: SessionContextValue = {
  status: SessionStatus.SignedIn,
  user: { email: EMAIL, name: 'Lucas' },
  signIn: vi.fn(),
  reconnect: vi.fn(),
  signOut: vi.fn(),
  getAccessToken: () => 'tok',
  redirectError: null,
}

function renderPagina(temaSalvo: Tema, salvarTema = vi.fn().mockResolvedValue(undefined)) {
  const contas: ContasContextValue = {
    status: 'ready',
    dados: dadosVazios({
      preferencias: [
        { id: 'p1', criadoEm: '2026-12-01', criadoPor: EMAIL, email: EMAIL, tema: temaSalvo },
      ],
    }),
    error: null,
    recarregar: vi.fn(),
    desfazer: vi.fn(),
    acoes: { salvarTema } as unknown as ContasContextValue['acoes'],
  }

  render(
    <MemoryRouter>
      <SessionContext.Provider value={SESSAO}>
        <ContasContext.Provider value={contas}>
          <TemaProvider>
            <AparenciaPage />
          </TemaProvider>
        </ContasContext.Provider>
      </SessionContext.Provider>
    </MemoryRouter>,
  )

  return { salvarTema }
}

afterEach(() => {
  delete document.documentElement.dataset.tema
  vi.clearAllMocks()
})

describe('AparenciaPage', () => {
  it('declara a pose topo e volta para os Ajustes', () => {
    renderPagina('coral')

    expect(useCena).toHaveBeenCalledWith('topo')
    expect(screen.getByRole('heading', { name: 'Aparência' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/ajustes')
  })

  it('Aparência lista os 7 temas com prévia das ondas e marca o atual', () => {
    renderPagina('petroleo')

    const botoes = screen.getAllByRole('button')
    expect(botoes).toHaveLength(7)

    for (const tema of Object.values(TEMAS)) {
      const botao = screen.getByRole('button', { name: new RegExp(tema.nome) })
      const cores = Array.from(
        botao.querySelectorAll('[data-previa] rect, [data-previa] path'),
      ).map((elemento) => elemento.getAttribute('fill'))
      expect(cores).toEqual([...tema.onda, tema.fundo])
    }

    expect(screen.getByRole('button', { name: /Petróleo/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Coral/ })).toHaveAttribute('aria-pressed', 'false')
  })

  it('tocar num tema aplica na hora e salva', async () => {
    const { salvarTema } = renderPagina('coral')

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Ameixa/ }))
    })

    expect(salvarTema).toHaveBeenCalledWith('ameixa')
    expect(document.documentElement.dataset.tema).toBe('ameixa')
    expect(screen.getByRole('button', { name: /Ameixa/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('falha ao salvar volta ao tema anterior e mostra o erro', async () => {
    renderPagina('coral', vi.fn().mockRejectedValue(new Error('Sem conexão com a planilha.')))

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Índigo/ }))
    })

    expect(document.documentElement.dataset.tema).toBe('coral')
    expect(screen.getByRole('button', { name: /Coral/ })).toHaveAttribute('aria-pressed', 'true')

    const item = screen.getByRole('button', { name: /Índigo/ }).closest('li')
    if (!item) throw new Error('item do Índigo ausente')
    expect(within(item).getByRole('alert')).toHaveTextContent('Sem conexão com a planilha.')
  })
})
