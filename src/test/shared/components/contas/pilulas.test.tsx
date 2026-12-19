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

  it('busca ao digitar filtra as pílulas', () => {
    render(<Pilulas opcoes={OPCOES} valor="lucas" onChange={vi.fn()} />)

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'yas' } })

    expect(screen.queryByRole('button', { name: 'Lucas' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Yasmin' })).toBeInTheDocument()
  })

  it('sem busca mostra a pílula "+ Nova pessoa"', () => {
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

  it('digitar um nome sem pílula igual sugere criar com esse nome, evitando duplicar', () => {
    const onCriar = vi.fn()
    render(
      <Pilulas
        opcoes={OPCOES}
        valor="lucas"
        onChange={vi.fn()}
        novo={{ rotulo: '+ Nova pessoa', onCriar }}
      />,
    )

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'Mãe da Yasmin' } })
    const botaoNovo = screen.getByRole('button', { name: '+ Nova Mãe da Yasmin' })
    fireEvent.click(botaoNovo)
    expect(onCriar).toHaveBeenCalledWith('Mãe da Yasmin')

    // Com uma pílula já existente com esse nome, não sugere criar de novo.
    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'Lucas' } })
    expect(screen.queryByRole('button', { name: /\+ Nova Lucas/ })).not.toBeInTheDocument()
  })
})
