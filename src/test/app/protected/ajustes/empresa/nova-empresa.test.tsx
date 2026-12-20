import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { NovaEmpresa } from '@/app/protected/ajustes/empresa/nova-empresa'
import {
  ContasContext,
  type AcoesContas,
  type ContasContextValue,
} from '@/shared/contexts/contas/context'
import { SessionContext } from '@/shared/contexts/session/context'
import { SessionStatus } from '@/shared/contexts/session/types'
import { dadosVazios, umaEmpresa } from '@/test/shared/domain/contas/dados-de-teste'

// `usePessoasDoCasal` (de `@/shared/hooks/use-pessoas-do-casal`) lê o
// `SpreadsheetContext` direto via `useContext` — sem um `SpreadsheetContext.Provider`
// nestes testes, `fileId` fica `null` e ela nunca chama o `driveService`, só
// usa quem está na sessão (e quem aparece nos dados, se houver).
vi.mock('@/shared/service/drive/service', () => ({
  driveService: { listPeople: vi.fn().mockResolvedValue([]) },
}))

function renderForm(
  opcoes: {
    salvarEmpresa?: ReturnType<typeof vi.fn>
    empresaExistente?: Parameters<typeof NovaEmpresa>[0]['empresaExistente']
  } = {},
) {
  const salvarEmpresa = opcoes.salvarEmpresa ?? vi.fn().mockResolvedValue(umaEmpresa())
  const onSalvar = vi.fn()
  const onVoltar = vi.fn()

  const valorSessao = {
    status: SessionStatus.SignedIn,
    user: { email: 'lucas@x.com', name: 'Lucas Viscaino' },
    signIn: vi.fn(),
    reconnect: vi.fn(),
    signOut: vi.fn(),
    getAccessToken: () => 'tok',
    redirectError: null,
  }

  const valorContas: ContasContextValue = {
    status: 'ready',
    dados: dadosVazios(),
    error: null,
    recarregar: vi.fn(),
    desfazer: vi.fn(),
    acoes: { salvarEmpresa } as unknown as AcoesContas,
  }

  render(
    <SessionContext.Provider value={valorSessao}>
      <ContasContext.Provider value={valorContas}>
        <NovaEmpresa
          empresaExistente={opcoes.empresaExistente}
          onSalvar={onSalvar}
          onVoltar={onVoltar}
        />
      </ContasContext.Provider>
    </SessionContext.Provider>,
  )

  return { salvarEmpresa, onSalvar, onVoltar }
}

describe('NovaEmpresa', () => {
  it('mostra os campos: nome, dono, CNPJ, DAS (valor e dia) e limite anual', () => {
    renderForm()

    expect(screen.getByRole('heading', { name: 'Nova empresa' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nome')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lucas' })).toBeInTheDocument()
    expect(screen.getByLabelText('CNPJ (opcional)')).toBeInTheDocument()
    expect(screen.getByLabelText('Valor')).toBeInTheDocument()
    expect(screen.getByLabelText('Vence dia')).toBeInTheDocument()
    expect(screen.getByLabelText('Limite anual (opcional)')).toBeInTheDocument()
  })

  it('o botão Salvar empresa começa desabilitado sem nome/DAS preenchidos', () => {
    renderForm()

    expect(screen.getByRole('button', { name: 'Salvar empresa' })).toBeDisabled()
  })

  it('preencher nome, dono, DAS (sem CNPJ nem limite) e salvar chama salvarEmpresa', async () => {
    const { salvarEmpresa, onSalvar } = renderForm()

    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Lucas Viscaino MEI' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lucas' }))
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '80,00' } })
    fireEvent.change(screen.getByLabelText('Vence dia'), { target: { value: '20' } })

    expect(screen.getByRole('button', { name: 'Salvar empresa' })).not.toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Salvar empresa' }))

    await waitFor(() =>
      expect(salvarEmpresa).toHaveBeenCalledWith(
        expect.objectContaining({
          nome: 'Lucas Viscaino MEI',
          dono: 'lucas@x.com',
          dasValor: 8000,
          dasDia: 20,
        }),
      ),
    )
    const chamada = salvarEmpresa.mock.calls[0][0]
    expect(chamada.cnpj).toBeUndefined()
    expect(chamada.limiteAnual).toBeUndefined()
    expect(onSalvar).toHaveBeenCalledTimes(1)
  })

  it('CNPJ e limite anual são opcionais mas, preenchidos, entram no pedido', async () => {
    const { salvarEmpresa } = renderForm()

    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Lucas Viscaino MEI' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lucas' }))
    fireEvent.change(screen.getByLabelText('CNPJ (opcional)'), {
      target: { value: '12.345.678/0001-90' },
    })
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '80,00' } })
    fireEvent.change(screen.getByLabelText('Vence dia'), { target: { value: '20' } })
    fireEvent.change(screen.getByLabelText('Limite anual (opcional)'), {
      target: { value: '81.000,00' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Salvar empresa' }))

    await waitFor(() =>
      expect(salvarEmpresa).toHaveBeenCalledWith(
        expect.objectContaining({
          cnpj: '12.345.678/0001-90',
          limiteAnual: 8100000,
        }),
      ),
    )
  })

  it('empresa existente vem com os campos preenchidos (editar)', () => {
    const empresa = umaEmpresa({
      nome: 'Lucas Viscaino MEI',
      dono: 'lucas@x.com',
      cnpj: '12.345.678/0001-90',
      dasValor: 8000,
      dasDia: 20,
      limiteAnual: 8100000,
    })
    renderForm({ empresaExistente: empresa })

    expect(screen.getByRole('heading', { name: 'Editar empresa' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nome')).toHaveValue('Lucas Viscaino MEI')
    expect(screen.getByLabelText('CNPJ (opcional)')).toHaveValue('12.345.678/0001-90')
    expect(screen.getByLabelText('Valor')).toHaveValue('80,00')
    expect(screen.getByLabelText('Vence dia')).toHaveValue(20)
    expect(screen.getByLabelText('Limite anual (opcional)')).toHaveValue('81.000,00')
  })

  it('Voltar chama onVoltar', () => {
    const { onVoltar } = renderForm()

    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))

    expect(onVoltar).toHaveBeenCalledTimes(1)
  })

  it('erro ao salvar aparece abaixo do botão', async () => {
    const salvarEmpresa = vi.fn().mockRejectedValue(new Error('Não deu pra salvar a empresa.'))
    renderForm({ salvarEmpresa })

    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Lucas Viscaino MEI' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lucas' }))
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '80,00' } })
    fireEvent.change(screen.getByLabelText('Vence dia'), { target: { value: '20' } })

    fireEvent.click(screen.getByRole('button', { name: 'Salvar empresa' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu pra salvar a empresa.')
  })
})
