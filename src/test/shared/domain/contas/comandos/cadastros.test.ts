import { describe, expect, it } from 'vitest'
import {
  salvarCategoria,
  salvarConfig,
  salvarPessoa,
  salvarTema,
} from '@/shared/domain/contas/comandos'
import type { Preferencia } from '@/shared/domain/contas/types'
import {
  dadosVazios,
  umaCategoria,
  umaConta,
  umaEntrada,
  umRecebimento,
} from '@/test/shared/domain/contas/dados-de-teste'
import { agora, dadosIniciais, EMAIL, HOJE } from './base'

const preferencia = (mudancas: Partial<Preferencia> = {}): Preferencia => ({
  id: 'pref-1',
  criadoEm: '2026-12-01',
  criadoPor: EMAIL,
  email: EMAIL,
  tema: 'coral',
  ...mudancas,
})

describe('salvarPessoa', () => {
  it('pessoa nova fica registrada por quem usa', () => {
    const { valor } = salvarPessoa(dadosVazios(), { nome: 'Mãe' }, agora())
    expect(valor).toEqual({ nome: 'Mãe', id: 'novo-1', criadoEm: HOJE, criadoPor: EMAIL })
  })
})

describe('salvarCategoria', () => {
  const casa = umaCategoria()
  const salario = umaCategoria({ id: 'cat-salario', nome: 'Salário', tipo: 'entrada' })
  const livre = umaCategoria({ id: 'cat-livre', nome: 'Livre' })

  it('categoria em uso por conta, entrada ou recebimento não pode ser apagada', () => {
    const dados = dadosIniciais({
      categorias: [casa, salario, livre],
      entradas: [umaEntrada({ categoriaId: 'cat-salario' })],
      recebimentos: [umRecebimento({ categoriaId: 'cat-livre' })],
    })
    for (const categoria of [casa, salario, livre]) {
      expect(() => salvarCategoria(dados, { ...categoria, apagadoEm: HOJE }, agora())).toThrow(
        'Essa categoria está em uso. Esconda em vez de apagar.',
      )
    }
  })

  it('em uso pode ser escondida; sem uso pode ser apagada (exclusão)', () => {
    const dados = dadosIniciais({ categorias: [casa, livre] })

    expect(salvarCategoria(dados, { ...casa, escondida: true }, agora()).plano.atualizar).toEqual([
      { aba: 'categorias', id: 'cat-casa', campos: { escondida: true } },
    ])
    const apagar = salvarCategoria(dados, { ...livre, apagadoEm: HOJE }, agora())
    expect(apagar.plano.atualizar).toEqual([
      { aba: 'categorias', id: 'cat-livre', campos: { apagadoEm: HOJE } },
    ])
    expect(apagar.exclusao).toBe(true)
  })

  it('uso por item apagado não conta', () => {
    const dados = dadosVazios({
      categorias: [casa],
      contas: [umaConta({ apagadoEm: '2026-12-02' })],
    })
    expect(() => salvarCategoria(dados, { ...casa, apagadoEm: HOJE }, agora())).not.toThrow()
  })
})

describe('salvarConfig', () => {
  it('vai inteira, fora do plano', () => {
    const config = { saldoInicial: 5000, dataInicio: '2026-12-01' }
    expect(salvarConfig(dadosVazios(), config)).toEqual({
      plano: { inserir: {}, atualizar: [] },
      config,
    })
  })
})

describe('salvarTema', () => {
  it('sem preferência, cria a do e-mail de quem usa', () => {
    expect(salvarTema(dadosVazios(), 'floresta', agora()).plano).toEqual({
      inserir: {
        preferencias: [
          { id: 'novo-1', criadoEm: HOJE, criadoPor: EMAIL, email: EMAIL, tema: 'floresta' },
        ],
      },
      atualizar: [],
    })
  })

  it('com preferência, muda só o tema', () => {
    const dados = dadosVazios({ preferencias: [preferencia()] })
    expect(salvarTema(dados, 'floresta', agora()).plano).toEqual({
      inserir: {},
      atualizar: [{ aba: 'preferencias', id: 'pref-1', campos: { tema: 'floresta' } }],
    })
  })

  it('mesmo tema não tem nada a gravar', () => {
    const dados = dadosVazios({ preferencias: [preferencia()] })
    expect(salvarTema(dados, 'coral', agora()).plano).toEqual({ inserir: {}, atualizar: [] })
  })

  it('preferência de outro e-mail ou apagada não conta', () => {
    const dados = dadosVazios({
      preferencias: [
        preferencia({ id: 'outra', email: 'lucas@x.com' }),
        preferencia({ id: 'velha', apagadoEm: '2026-12-02' }),
      ],
    })
    expect(salvarTema(dados, 'floresta', agora()).plano.inserir.preferencias).toHaveLength(1)
  })
})
