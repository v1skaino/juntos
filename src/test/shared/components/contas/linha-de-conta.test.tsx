import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LinhaDeConta } from '@/shared/components/contas/linha-de-conta'

describe('LinhaDeConta', () => {
  it('mostra dia, nome, situação, dono e valor', () => {
    render(
      <LinhaDeConta
        dia={15}
        nome="Luz"
        situacao={{ texto: 'vence em 4 dias · 34% acima', tom: 'neutro' }}
        dono="junto$"
        valor={24100}
        paga={false}
        onTogglePaga={vi.fn()}
      />,
    )

    expect(screen.getByText('15')).toBeInTheDocument()
    expect(screen.getByText('Luz')).toBeInTheDocument()
    expect(screen.getByText('vence em 4 dias · 34% acima')).toBeInTheDocument()
    expect(screen.getByText('junto$')).toBeInTheDocument()
    expect(screen.getByText('R$ 241,00')).toBeInTheDocument()
  })

  it('o quadradinho marca/desmarca como paga', () => {
    const onTogglePaga = vi.fn()
    render(
      <LinhaDeConta
        dia={5}
        nome="Aluguel"
        situacao={{ texto: 'paga por Yasmin dia 4', tom: 'paga' }}
        dono="junto$"
        valor={180000}
        paga
        onTogglePaga={onTogglePaga}
      />,
    )

    const botao = screen.getByRole('button', { name: 'Paga' })
    expect(botao).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(botao)
    expect(onTogglePaga).toHaveBeenCalledTimes(1)
  })

  it('o alvo de toque do quadradinho é de pelo menos 44x44, mesmo com o desenho menor', () => {
    render(
      <LinhaDeConta
        dia={5}
        nome="Aluguel"
        situacao={{ texto: 'vence em 4 dias', tom: 'neutro' }}
        dono="junto$"
        valor={180000}
        paga={false}
        onTogglePaga={vi.fn()}
      />,
    )

    const botao = screen.getByRole('button', { name: 'Marcar como paga' })
    expect(botao.className).toContain('min-h-11')
    expect(botao.className).toContain('min-w-11')
  })

  it('tocar na linha chama onClick', () => {
    const onClick = vi.fn()
    render(
      <LinhaDeConta
        dia={10}
        nome="Fatura Nubank"
        situacao={{ texto: 'fecha 3, vence 10', tom: 'neutro' }}
        dono="Lucas"
        valor={248000}
        paga={false}
        onClick={onClick}
      />,
    )

    fireEvent.click(screen.getByText('Fatura Nubank'))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('com `acao`, mostra o botão pequeno no lugar do quadradinho', () => {
    const onClick = vi.fn()
    render(
      <LinhaDeConta
        dia={5}
        nome="Studio Lume"
        situacao={{ texto: 'atrasado · com nota · Yasmin', tom: 'vencida' }}
        valor={150000}
        paga={false}
        acao={{ rotulo: 'Recebi', onClick }}
      />,
    )

    expect(screen.queryByRole('button', { name: 'Marcar como paga' })).not.toBeInTheDocument()
    const botao = screen.getByRole('button', { name: 'Recebi' })
    expect(botao.className).toContain('min-h-11')
    fireEvent.click(botao)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('sem `dono` não mostra a etiqueta; `rotuloMarcada` dá o nome do quadradinho marcado', () => {
    const { container } = render(
      <LinhaDeConta
        dia={5}
        nome="Salário"
        situacao={{ texto: 'recebido · Lucas', tom: 'paga' }}
        valor={660000}
        paga
        rotuloMarcada="Recebido"
      />,
    )

    expect(container.querySelector('.rounded-full')).toBeNull()
    expect(screen.getByRole('button', { name: 'Recebido' })).toHaveAttribute('aria-pressed', 'true')
  })
})
