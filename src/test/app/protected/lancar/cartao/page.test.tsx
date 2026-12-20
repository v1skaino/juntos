import { fireEvent, screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { LancarCartaoPage } from '@/app/protected/lancar/cartao/page'
import type { AcoesContas } from '@/shared/contexts/contas/context'
import type { DadosContas } from '@/shared/domain/contas/types'
import { useCena } from '@/shared/hooks/use-cena'
import { renderComContas } from '@/test/helpers/render-com-contas'
import { umCartao } from '@/test/shared/domain/contas/dados-de-teste'

vi.mock('@/shared/hooks/use-cena', () => ({ useCena: vi.fn() }))

const PREFERENCIA_DA_YASMIN = {
  id: 'pref-y',
  criadoEm: '2026-12-01',
  criadoPor: 'yasmin@x.com',
  email: 'yasmin@x.com',
  tema: 'coral' as const,
}

function abrir(
  opcoes: { rota?: string; dados?: Partial<DadosContas>; acoes?: Partial<AcoesContas> } = {},
) {
  return renderComContas(
    <Routes>
      <Route path="/lancar/cartao" element={<LancarCartaoPage />} />
      <Route path="/cartoes" element={<p>Tela de cartões</p>} />
    </Routes>,
    {
      rota: opcoes.rota ?? '/lancar/cartao',
      dados: opcoes.dados ?? { preferencias: [PREFERENCIA_DA_YASMIN] },
      acoes: opcoes.acoes,
    },
  )
}

function preencher(rotulo: string, valor: string) {
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } })
}

function tocar(nome: string) {
  fireEvent.click(screen.getByRole('button', { name: nome }))
}

function preencherObrigatorios() {
  preencher('Apelido', 'Nubank do Lucas')
  preencher('Fecha dia', '3')
  preencher('Vence dia', '10')
  preencher('Limite', '8.000,00')
}

describe('LancarCartaoPage', () => {
  it('declara a pose topo', () => {
    abrir()
    expect(useCena).toHaveBeenCalledWith('topo')
    expect(screen.getByRole('heading', { name: 'Novo cartão' })).toBeInTheDocument()
  })

  it('novo cartão: prévia acompanha apelido, cor, dono e os 4 números', () => {
    abrir()
    const previa = screen.getByTestId('previa-cartao')

    preencher('Apelido', 'Nubank do Lucas')
    expect(previa).toHaveTextContent('Nubank do Lucas')
    expect(previa).toHaveTextContent('Lucas')

    expect(screen.getByRole('button', { name: 'Roxo' })).toHaveAttribute('aria-pressed', 'true')
    tocar('Laranja')
    expect(previa).toHaveAttribute('data-cor', '#F28C28')
    expect(screen.getByRole('button', { name: 'Laranja' })).toHaveAttribute('aria-pressed', 'true')

    tocar('Yasmin')
    expect(previa).toHaveTextContent('Yasmin')

    preencher('4 últimos números (opcional)', '4821')
    expect(previa).toHaveTextContent('•••• 4821')
  })

  it('fecha e vence 1–31: fora disso avisa e não salva', async () => {
    const salvarCartao = vi.fn().mockResolvedValue(umCartao())
    abrir({ acoes: { salvarCartao } })

    preencherObrigatorios()
    preencher('Fecha dia', '32')
    tocar('Salvar cartão')

    expect(await screen.findByRole('alert')).toHaveTextContent('O dia precisa estar entre 1 e 31.')
    expect(salvarCartao).not.toHaveBeenCalled()

    preencher('Fecha dia', '3')
    tocar('Salvar cartão')

    expect(await screen.findByText('Tela de cartões')).toBeInTheDocument()
    expect(salvarCartao).toHaveBeenCalledWith({
      apelido: 'Nubank do Lucas',
      cor: '#8A3FFC',
      dono: 'lucas@x.com',
      diaFechamento: 3,
      diaVencimento: 10,
      limite: 800000,
    })
  })

  it('últimos 4 números opcionais com aviso: só dígitos, no máximo 4', async () => {
    const salvarCartao = vi.fn().mockResolvedValue(umCartao())
    abrir({ acoes: { salvarCartao } })

    expect(
      screen.getByText('Só para reconhecer o cartão. Nunca peça o número inteiro.'),
    ).toBeInTheDocument()

    preencher('4 últimos números (opcional)', '1234 5678')
    expect(screen.getByLabelText('4 últimos números (opcional)')).toHaveValue('1234')

    preencher('4 últimos números (opcional)', '12')
    preencherObrigatorios()
    tocar('Salvar cartão')
    expect(await screen.findByRole('alert')).toHaveTextContent('Os últimos números são 4 dígitos.')

    preencher('4 últimos números (opcional)', '4821')
    tocar('Salvar cartão')
    await screen.findByText('Tela de cartões')
    expect(salvarCartao.mock.calls[0][0]).toMatchObject({ final4: '4821' })
  })

  it('sem apelido ou limite avisa abaixo do Salvar', () => {
    abrir()
    tocar('Salvar cartão')
    expect(screen.getByRole('alert')).toHaveTextContent('Preencha o apelido.')

    preencher('Apelido', 'Inter')
    tocar('Salvar cartão')
    expect(screen.getByRole('alert')).toHaveTextContent('Preencha o limite.')
  })

  it('editar cartão abre preenchido e salva com o id', async () => {
    const salvarCartao = vi.fn().mockResolvedValue(umCartao())
    const roxinho = umCartao({ final4: '1111' })
    abrir({
      rota: '/lancar/cartao?editar=cartao-1',
      dados: { cartoes: [roxinho], preferencias: [PREFERENCIA_DA_YASMIN] },
      acoes: { salvarCartao },
    })

    expect(screen.getByRole('heading', { name: 'Editar cartão' })).toBeInTheDocument()
    expect(screen.getByLabelText('Apelido')).toHaveValue('Roxinho')
    expect(screen.getByLabelText('Fecha dia')).toHaveValue(3)
    expect(screen.getByLabelText('Limite')).toHaveValue('5.000,00')
    // Cor fora da paleta continua escolhida.
    expect(screen.getByRole('button', { name: 'Cor atual' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    preencher('Vence dia', '12')
    tocar('Salvar cartão')

    await screen.findByText('Tela de cartões')
    expect(salvarCartao).toHaveBeenCalledWith({ ...roxinho, diaVencimento: 12 })
  })

  it('erro da ação aparece abaixo do Salvar e dá para tentar de novo', async () => {
    const mensagem =
      'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.'
    const salvarCartao = vi.fn().mockRejectedValue(new Error(mensagem))
    abrir({ acoes: { salvarCartao } })

    preencherObrigatorios()
    tocar('Salvar cartão')

    expect(await screen.findByRole('alert')).toHaveTextContent(mensagem)
    expect(screen.getByRole('button', { name: 'Salvar cartão' })).toBeEnabled()
    expect(screen.getByLabelText('Apelido')).toHaveValue('Nubank do Lucas')
  })

  it('editar cartão que não existe mais avisa', () => {
    abrir({ rota: '/lancar/cartao?editar=sumiu' })
    expect(screen.getByText('Esse cartão não existe mais.')).toBeInTheDocument()
  })
})
