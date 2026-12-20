import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  BotaoSalvar,
  Cabecalho,
  Campo,
  CLASSE_ENTRADA,
  ordem,
} from '@/shared/components/contas/formulario'

describe('formulario', () => {
  it('Campo liga o rótulo ao campo e mostra a dica', () => {
    render(
      <Campo rotulo="Descrição" dica="opcional">
        <input type="text" className={CLASSE_ENTRADA} />
      </Campo>,
    )
    expect(screen.getByLabelText('Descrição')).toBeInTheDocument()
    expect(screen.getByText('opcional')).toBeInTheDocument()
  })

  it('Cabecalho mostra o título e o "‹" chama onVoltar', () => {
    const onVoltar = vi.fn()
    render(<Cabecalho titulo="Nova conta" onVoltar={onVoltar} />)
    expect(screen.getByRole('heading', { name: 'Nova conta' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(onVoltar).toHaveBeenCalledOnce()
  })

  it('BotaoSalvar fica desabilitado enquanto ocupado', () => {
    const onClick = vi.fn()
    const { rerender } = render(
      <BotaoSalvar ocupado={false} onClick={onClick}>
        Salvar
      </BotaoSalvar>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(onClick).toHaveBeenCalledOnce()

    rerender(
      <BotaoSalvar ocupado onClick={onClick}>
        Salvar
      </BotaoSalvar>,
    )
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
  })

  it('ordem vira a variável --ordem', () => {
    expect(ordem(3)).toEqual({ '--ordem': 3 })
  })
})
