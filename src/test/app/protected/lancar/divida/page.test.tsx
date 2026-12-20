import { fireEvent, screen, waitFor } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NovaDividaPage } from '@/app/protected/lancar/divida/page'
import type { AcoesContas } from '@/shared/contexts/contas/context'
import type { DadosContas } from '@/shared/domain/contas/types'
import { renderComContas } from '@/test/helpers/render-com-contas'
import { umaPessoa, umMovimentoDivida } from '@/test/shared/domain/contas/dados-de-teste'

vi.mock('@/shared/hooks/use-cena', () => ({ useCena: vi.fn() }))

const HOJE = new Date(2026, 11, 11, 10, 0, 0)

function Local() {
  const { pathname } = useLocation()
  return <div data-testid="local">{decodeURIComponent(pathname)}</div>
}

const mae = umaPessoa({ id: 'p-mae', nome: 'Mãe da Yasmin' })
const pai = umaPessoa({ id: 'p-pai', nome: 'Pai' })

function renderNova(acoes: Partial<AcoesContas> = {}, dados: Partial<DadosContas> = {}) {
  return renderComContas(
    <Routes>
      <Route path="/lancar/divida" element={<NovaDividaPage />} />
      <Route path="*" element={<Local />} />
    </Routes>,
    {
      dados: {
        pessoas: [mae, pai],
        // Yasmin aparece nos dados: vira a outra do casal.
        movimentosDivida: [],
        cartoes: [],
        ...dados,
        contas: [],
        entradas: [],
        preferencias: [
          {
            id: 'pref-y',
            criadoEm: '2026-12-01',
            criadoPor: 'yasmin@x.com',
            email: 'yasmin@x.com',
            tema: 'coral',
          },
        ],
      } as Partial<DadosContas>,
      acoes,
      rota: '/lancar/divida',
    },
  )
}

function digitar(rotulo: string, texto: string) {
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: texto } })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(HOJE)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('NovaDividaPage', () => {
  it('nova dívida sem data', async () => {
    const salvarMovimentoDivida = vi.fn().mockResolvedValue(undefined)
    renderNova({ salvarMovimentoDivida })
    expect(screen.getByRole('heading', { name: 'Nova dívida' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salvar dívida' })).toBeDisabled()

    digitar('Valor', '15.000,00')
    fireEvent.click(screen.getByRole('button', { name: 'Pai' }))
    digitar('Para quê', 'Entrada do carro')
    expect(screen.getByRole('button', { name: 'Sem data' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Salvar dívida' }))

    await waitFor(() =>
      expect(salvarMovimentoDivida).toHaveBeenCalledWith({
        pessoaId: 'p-pai',
        sentido: 'devemos',
        credor: 'lucas@x.com',
        tipo: 'emprestimo',
        valor: 1500000,
        data: '2026-12-11',
        descricao: 'Entrada do carro',
      }),
    )
    expect(await screen.findByTestId('local')).toHaveTextContent(
      '/dividas/p-pai:devemos:lucas@x.com',
    )
  })

  it('nova dívida parcelada (500 em 3x a partir de 10/01)', async () => {
    const salvarMovimentoDivida = vi.fn().mockResolvedValue(undefined)
    renderNova({ salvarMovimentoDivida })

    digitar('Valor', '500')
    fireEvent.click(screen.getByRole('button', { name: 'Devem pra vocês' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mãe da Yasmin' }))
    digitar('Para quê', 'Conserto do carro')
    expect(screen.getByText('Quem emprestou')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Yasmin' }))
    fireEvent.click(screen.getByRole('button', { name: 'Parcelada' }))
    digitar('Parcelas', '3')
    digitar('1º vencimento', '2027-01-10')
    expect(
      screen.getByText('3x de R$ 166,66 (1ª de R$ 166,68) a partir de 10/01'),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar dívida' }))

    await waitFor(() =>
      expect(salvarMovimentoDivida).toHaveBeenCalledWith({
        pessoaId: 'p-mae',
        sentido: 'devem',
        credor: 'yasmin@x.com',
        tipo: 'emprestimo',
        valor: 50000,
        data: '2026-12-11',
        descricao: 'Conserto do carro',
        parcelas: 3,
        primeiroVencimento: '2027-01-10',
      }),
    )
  })

  it('parcelado sem primeiro vencimento é recusado', async () => {
    const salvarMovimentoDivida = vi.fn().mockResolvedValue(undefined)
    renderNova({ salvarMovimentoDivida })
    digitar('Valor', '500')
    fireEvent.click(screen.getByRole('button', { name: 'Mãe da Yasmin' }))
    fireEvent.click(screen.getByRole('button', { name: 'Parcelada' }))
    digitar('Parcelas', '3')
    fireEvent.click(screen.getByRole('button', { name: 'Salvar dívida' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Informe o primeiro vencimento.')
    expect(salvarMovimentoDivida).not.toHaveBeenCalled()

    // Parcelas quebradas também são recusadas (nunca vira NaN gravado).
    digitar('1º vencimento', '2027-01-10')
    digitar('Parcelas', '2,5')
    fireEvent.click(screen.getByRole('button', { name: 'Salvar dívida' }))
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'O número de parcelas precisa ser um número inteiro maior que zero.',
      ),
    )
    expect(salvarMovimentoDivida).not.toHaveBeenCalled()
  })

  it('sem com quem é recusado com a mensagem sob o botão', async () => {
    renderNova()
    digitar('Valor', '100')
    fireEvent.click(screen.getByRole('button', { name: 'Salvar dívida' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Escolha com quem é a dívida.')
  })

  it('avisa quando já existe uma dívida com a pessoa (o valor soma)', () => {
    renderNova(
      {},
      {
        movimentosDivida: [
          umMovimentoDivida({
            pessoaId: 'p-pai',
            sentido: 'devemos',
            credor: 'lucas@x.com',
            valor: 10000,
          }),
        ],
      },
    )
    fireEvent.click(screen.getByRole('button', { name: 'Pai' }))
    expect(
      screen.getByText('Você já tem uma dívida com Pai. O valor soma a ela.'),
    ).toBeInTheDocument()
  })

  it('+ Nova pessoa com nome já cadastrado escolhe a existente', async () => {
    const salvarPessoa = vi.fn()
    renderNova({ salvarPessoa })
    fireEvent.click(screen.getByRole('button', { name: '+ Nova pessoa' }))
    const campo = screen.getByRole('textbox', { name: /nome/i })
    fireEvent.change(campo, { target: { value: 'mae da yasmin' } })
    fireEvent.keyDown(campo, { key: 'Enter' })
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Mãe da Yasmin' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    )
    expect(salvarPessoa).not.toHaveBeenCalled()
  })

  it('+ Nova pessoa com nome novo cadastra e já escolhe', async () => {
    const salvarPessoa = vi.fn().mockResolvedValue(umaPessoa({ id: 'p-tia', nome: 'Tia' }))
    renderNova({ salvarPessoa })
    fireEvent.click(screen.getByRole('button', { name: '+ Nova pessoa' }))
    const campo = screen.getByRole('textbox', { name: /nome/i })
    fireEvent.change(campo, { target: { value: 'Tia' } })
    fireEvent.keyDown(campo, { key: 'Enter' })
    await waitFor(() => expect(salvarPessoa).toHaveBeenCalledWith({ nome: 'Tia' }))
  })
})
