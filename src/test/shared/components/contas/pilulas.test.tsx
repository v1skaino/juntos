import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Pilulas } from '@/shared/components/contas/pilulas'

const OPCOES = [
  { valor: 'lucas', rotulo: 'Lucas' },
  { valor: 'yasmin', rotulo: 'Yasmin' },
]

describe('Pilulas', () => {
  it('marca a escolhida e troca ao tocar numa pílula', () => {
    const onChange = vi.fn()
    render(<Pilulas opcoes={OPCOES} valor="lucas" onChange={onChange} />)

    expect(screen.getByRole('button', { name: 'Lucas' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Yasmin' })).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(screen.getByRole('button', { name: 'Yasmin' }))
    expect(onChange).toHaveBeenCalledWith('yasmin')
  })

  it('sem "buscar", o campo de busca não aparece', () => {
    render(<Pilulas opcoes={OPCOES} valor="lucas" onChange={vi.fn()} />)
    expect(screen.queryByLabelText('Buscar')).not.toBeInTheDocument()
  })

  it('com "buscar", o campo filtra as pílulas ao digitar', () => {
    render(<Pilulas opcoes={OPCOES} valor="lucas" onChange={vi.fn()} buscar />)

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'yas' } })

    expect(screen.queryByRole('button', { name: 'Lucas' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Yasmin' })).toBeInTheDocument()
  })

  it('sem busca mostra a pílula estática "+ Nova pessoa"', () => {
    render(
      <Pilulas
        opcoes={OPCOES}
        valor="lucas"
        onChange={vi.fn()}
        novo={{ rotulo: '+ Nova pessoa', onCriar: vi.fn() }}
      />,
    )

    expect(screen.getByRole('button', { name: '+ Nova pessoa' })).toBeInTheDocument()
  })

  it('buscando um nome sem pílula igual sugere criar com esse nome, evitando duplicar', () => {
    const onCriar = vi.fn()
    render(
      <Pilulas
        opcoes={OPCOES}
        valor="lucas"
        onChange={vi.fn()}
        buscar
        novo={{ rotulo: '+ Nova pessoa', onCriar }}
      />,
    )

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'Mãe da Yasmin' } })
    fireEvent.click(screen.getByRole('button', { name: '+ Nova Mãe da Yasmin' }))
    expect(onCriar).toHaveBeenCalledWith('Mãe da Yasmin')

    // Com uma pílula já existente com esse nome, não sugere criar de novo.
    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'Lucas' } })
    expect(screen.queryByRole('button', { name: /\+ Nova Lucas/ })).not.toBeInTheDocument()
  })

  it('tocar em "+ Nova pessoa" sem texto abre um campo para digitar o nome, já focado', () => {
    render(
      <Pilulas
        opcoes={OPCOES}
        valor="lucas"
        onChange={vi.fn()}
        novo={{ rotulo: '+ Nova pessoa', onCriar: vi.fn() }}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '+ Nova pessoa' }))

    const campo = screen.getByLabelText('Nome')
    expect(campo).toHaveFocus()
  })

  it('confirmar o nome digitado chama onCriar com o nome sem espaços nas pontas', () => {
    const onCriar = vi.fn()
    render(
      <Pilulas
        opcoes={OPCOES}
        valor="lucas"
        onChange={vi.fn()}
        novo={{ rotulo: '+ Nova pessoa', onCriar }}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '+ Nova pessoa' }))
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: '  Mãe da Yasmin  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))

    expect(onCriar).toHaveBeenCalledWith('Mãe da Yasmin')
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
  })

  it('confirmar vazio é ignorado (não chama onCriar nem fecha o campo)', () => {
    const onCriar = vi.fn()
    render(
      <Pilulas
        opcoes={OPCOES}
        valor="lucas"
        onChange={vi.fn()}
        novo={{ rotulo: '+ Nova pessoa', onCriar }}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '+ Nova pessoa' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))

    expect(onCriar).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Nome')).toBeInTheDocument()
  })

  it('a tecla Enter no campo também confirma', () => {
    const onCriar = vi.fn()
    render(
      <Pilulas
        opcoes={OPCOES}
        valor="lucas"
        onChange={vi.fn()}
        novo={{ rotulo: '+ Nova pessoa', onCriar }}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '+ Nova pessoa' }))
    const campo = screen.getByLabelText('Nome')
    fireEvent.change(campo, { target: { value: 'Mãe da Yasmin' } })
    fireEvent.keyDown(campo, { key: 'Enter' })

    expect(onCriar).toHaveBeenCalledWith('Mãe da Yasmin')
  })
})
