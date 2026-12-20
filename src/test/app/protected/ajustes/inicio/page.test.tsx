import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { InicioPage } from '@/app/protected/ajustes/inicio/page'
import { renderComContas } from '@/test/helpers/render-com-contas'

describe('InicioPage', () => {
  it('volta para os Ajustes', () => {
    renderComContas(<InicioPage />, {
      dados: { config: { saldoInicial: 0, dataInicio: '2026-12-01' } },
    })

    expect(screen.getByRole('heading', { name: 'Início das contas' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/ajustes')
  })

  it('mostra o saldo inicial e a data de início atuais', () => {
    renderComContas(<InicioPage />, {
      dados: { config: { saldoInicial: 150000, dataInicio: '2026-01-15' } },
    })

    expect(screen.getByLabelText('Saldo inicial')).toHaveValue('1.500,00')
    expect(screen.getByLabelText('Data de início')).toHaveValue('2026-01-15')
  })

  it('salvar saldo inicial e data chama salvarConfig com os valores novos', async () => {
    const salvarConfig = vi.fn().mockResolvedValue(undefined)
    renderComContas(<InicioPage />, {
      dados: { config: { saldoInicial: 0, dataInicio: '2026-12-01' } },
      acoes: { salvarConfig },
    })

    fireEvent.change(screen.getByLabelText('Saldo inicial'), { target: { value: '2.000,00' } })
    fireEvent.change(screen.getByLabelText('Data de início'), {
      target: { value: '2026-11-01' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await screen.findByRole('button', { name: 'Salvar' })

    expect(salvarConfig).toHaveBeenCalledWith({ saldoInicial: 200000, dataInicio: '2026-11-01' })
  })

  it('erro ao salvar aparece abaixo do botão', async () => {
    const salvarConfig = vi.fn().mockRejectedValue(new Error('Não deu pra salvar.'))
    renderComContas(<InicioPage />, {
      dados: { config: { saldoInicial: 0, dataInicio: '2026-12-01' } },
      acoes: { salvarConfig },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu pra salvar.')
  })
})
