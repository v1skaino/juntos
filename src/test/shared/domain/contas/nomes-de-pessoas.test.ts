import { describe, expect, it } from 'vitest'
import {
  limparNome,
  normalizarNome,
  pessoaAtiva,
  pessoaComNome,
} from '@/shared/domain/contas/nomes-de-pessoas'
import { umaPessoa } from '@/test/shared/domain/contas/dados-de-teste'

describe('normalizarNome', () => {
  it('ignora acento, caixa e espaço sobrando', () => {
    expect(normalizarNome('  Mãe  da YASMIN ')).toBe('mae da yasmin')
  })
})

describe('limparNome', () => {
  it('tira o espaço sobrando e junta os do meio, sem mexer em acento nem caixa', () => {
    expect(limparNome('  Mãe   da Yasmin ')).toBe('Mãe da Yasmin')
  })
})

describe('pessoaAtiva', () => {
  it('apagada ou arquivada não é ativa', () => {
    expect(pessoaAtiva(umaPessoa())).toBe(true)
    expect(pessoaAtiva(umaPessoa({ apagadoEm: '2026-12-01T00:00:00Z' }))).toBe(false)
    expect(pessoaAtiva(umaPessoa({ arquivadaEm: '2026-12-01T00:00:00Z' }))).toBe(false)
  })
})

describe('pessoaComNome', () => {
  const pessoas = [
    umaPessoa({ id: 'mae', nome: 'Mãe da Yasmin' }),
    umaPessoa({ id: 'pai', nome: 'Pai', arquivadaEm: '2026-12-01T00:00:00Z' }),
  ]

  it('acha a ativa com o mesmo nome normalizado', () => {
    expect(pessoaComNome(pessoas, ' mae  DA yasmin')?.id).toBe('mae')
  })

  it('ignora a arquivada e a de excetoId', () => {
    expect(pessoaComNome(pessoas, 'Pai')).toBeUndefined()
    expect(pessoaComNome(pessoas, 'Mãe da Yasmin', 'mae')).toBeUndefined()
  })
})
