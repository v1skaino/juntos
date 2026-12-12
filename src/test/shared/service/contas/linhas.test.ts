import { describe, expect, it } from 'vitest'
import { linhaParaObjeto, objetoParaLinha } from '@/shared/service/contas/linhas'

describe('objetoParaLinha / linhaParaObjeto', () => {
  it('linha ⇄ objeto preserva centavos, datas e alocacao em JSON', () => {
    const colunas = ['id', 'valor', 'data', 'alocacao', 'removida', 'descricao']
    const objeto = {
      id: 'abc',
      valor: 12345,
      data: '2026-03-10',
      alocacao: {
        semData: 1000,
        comData: [{ contaId: 'c1', indice: 0, valor: 500 }],
      },
      removida: true,
      descricao: undefined,
    }

    const linha = objetoParaLinha(colunas, objeto)

    expect(linha[0]).toBe('abc')
    expect(linha[1]).toBe(12345)
    expect(linha[2]).toBe('2026-03-10')
    expect(linha[3]).toBe(JSON.stringify(objeto.alocacao))
    expect(linha[4]).toBe('TRUE')
    expect(linha[5]).toBe('')

    const devolta = linhaParaObjeto(colunas, linha)

    expect(devolta).toEqual({
      id: 'abc',
      valor: 12345,
      data: '2026-03-10',
      alocacao: objeto.alocacao,
      removida: true,
    })
  })

  it('celula vazia volta como undefined (chave ausente no objeto)', () => {
    const colunas = ['id', 'arquivadaEm']
    const linha = ['abc', '']

    expect(linhaParaObjeto(colunas, linha)).toEqual({ id: 'abc' })
  })

  it('boolean falso é gravado como FALSE e volta como false', () => {
    const colunas = ['escondida']
    const linha = objetoParaLinha(colunas, { escondida: false })

    expect(linha[0]).toBe('FALSE')
    expect(linhaParaObjeto(colunas, linha)).toEqual({ escondida: false })
  })

  it('numero permanece numero (nunca vira string)', () => {
    const colunas = ['valor']
    const linha = objetoParaLinha(colunas, { valor: 999 })

    expect(linha[0]).toBe(999)
    expect(typeof linha[0]).toBe('number')
    expect(linhaParaObjeto(colunas, linha)).toEqual({ valor: 999 })
  })
})
