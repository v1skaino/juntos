import { fireEvent, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { EscolherPessoa, normalizarNome } from '@/shared/components/contas/escolher-pessoa'
import { renderComContas } from '@/test/helpers/render-com-contas'
import { umaPessoa } from '@/test/shared/domain/contas/dados-de-teste'

const PESSOAS = [
  umaPessoa({ id: 'mae', nome: 'Mãe da Yasmin' }),
  umaPessoa({ id: 'velha', nome: 'Tio Zé', arquivadaEm: '2026-11-01' }),
]

const PREFERENCIA_DA_YASMIN = {
  id: 'pref-y',
  criadoEm: '2026-12-01',
  criadoPor: 'yasmin@x.com',
  email: 'yasmin@x.com',
  tema: 'coral' as const,
}

function Controlado({
  inicial = null,
  onChange,
  permitirNova = true,
}: {
  inicial?: string | null
  onChange?(v: string | null): void
  permitirNova?: boolean
}) {
  const [valor, setValor] = useState<string | null>(inicial)
  return (
    <>
      <EscolherPessoa
        valor={valor}
        onChange={(v) => {
          setValor(v)
          onChange?.(v)
        }}
        permitirNova={permitirNova}
      />
      <output>{valor ?? 'ninguém'}</output>
    </>
  )
}

function abrir(salvarPessoa = vi.fn(), props: Parameters<typeof Controlado>[0] = {}) {
  return renderComContas(<Controlado {...props} />, {
    dados: { pessoas: PESSOAS, preferencias: [PREFERENCIA_DA_YASMIN] },
    acoes: { salvarPessoa },
  })
}

describe('normalizarNome', () => {
  it('ignora acento, caixa e espaço sobrando', () => {
    expect(normalizarNome('  Mãe  da YASMIN ')).toBe('mae da yasmin')
  })
})

describe('EscolherPessoa', () => {
  it('mostra Ninguém, as pessoas ativas e o outro do casal (não quem está usando)', () => {
    abrir()

    expect(screen.getByRole('button', { name: 'Ninguém' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Mãe da Yasmin' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Yasmin' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Lucas' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tio Zé' })).not.toBeInTheDocument()
  })

  it('escolher a Yasmin devolve o e-mail; Ninguém devolve null', () => {
    abrir()

    fireEvent.click(screen.getByRole('button', { name: 'Yasmin' }))
    expect(screen.getByRole('status')).toHaveTextContent('yasmin@x.com')

    fireEvent.click(screen.getByRole('button', { name: 'Ninguém' }))
    expect(screen.getByRole('status')).toHaveTextContent('ninguém')
  })

  it('sem permitirNova não mostra + Nova pessoa', () => {
    abrir(vi.fn(), { permitirNova: false })
    expect(screen.queryByRole('button', { name: '+ Nova pessoa' })).not.toBeInTheDocument()
  })

  it('+ Nova pessoa sugere a parecida e tocar nela escolhe sem criar', () => {
    const salvarPessoa = vi.fn()
    abrir(salvarPessoa)

    fireEvent.click(screen.getByRole('button', { name: '+ Nova pessoa' }))
    fireEvent.change(screen.getByLabelText('Nome da pessoa'), { target: { value: 'MAE' } })

    expect(screen.getByText('Já cadastrada:')).toBeInTheDocument()
    const [, sugestao] = screen.getAllByRole('button', { name: 'Mãe da Yasmin' })
    fireEvent.click(sugestao)

    expect(salvarPessoa).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('mae')
    expect(screen.queryByLabelText('Nome da pessoa')).not.toBeInTheDocument()
  })

  it('nome novo cadastra a pessoa e já escolhe', async () => {
    const salvarPessoa = vi.fn().mockResolvedValue(umaPessoa({ id: 'tia', nome: 'Tia Rosa' }))
    abrir(salvarPessoa)

    fireEvent.click(screen.getByRole('button', { name: '+ Nova pessoa' }))
    fireEvent.change(screen.getByLabelText('Nome da pessoa'), {
      target: { value: '  Tia   Rosa ' },
    })
    expect(screen.queryByText('Já cadastrada:')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))

    expect(salvarPessoa).toHaveBeenCalledWith({ nome: 'Tia Rosa' })
    expect(await screen.findByRole('status')).toHaveTextContent('tia')
    expect(screen.queryByLabelText('Nome da pessoa')).not.toBeInTheDocument()
  })

  it('erro ao cadastrar aparece abaixo do Adicionar e o campo fica', async () => {
    const salvarPessoa = vi.fn().mockRejectedValue(new Error('Sem conexão.'))
    abrir(salvarPessoa)

    fireEvent.click(screen.getByRole('button', { name: '+ Nova pessoa' }))
    fireEvent.change(screen.getByLabelText('Nome da pessoa'), { target: { value: 'Tia' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão.')
    expect(screen.getByLabelText('Nome da pessoa')).toHaveValue('Tia')
  })
})
