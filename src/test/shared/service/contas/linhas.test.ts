import { describe, expect, it } from 'vitest'
import type { ColunaDefinicao } from '@/shared/service/contas/abas'
import { linhaParaObjeto, objetoParaLinha } from '@/shared/service/contas/linhas'

describe('objetoParaLinha / linhaParaObjeto', () => {
  const colunas: ColunaDefinicao[] = [
    { nome: 'id', tipo: 'texto' },
    { nome: 'valor', tipo: 'centavos' },
    { nome: 'data', tipo: 'data' },
    { nome: 'alocacao', tipo: 'json' },
    { nome: 'removida', tipo: 'bool' },
    { nome: 'descricao', tipo: 'texto' },
  ]
  const header = colunas.map((c) => c.nome)

  it('linha ⇄ objeto preserva centavos, datas e alocacao em JSON', () => {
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

    const linha = objetoParaLinha(header, colunas, objeto)

    expect(linha[0]).toBe('abc')
    expect(linha[1]).toBe(12345)
    expect(linha[2]).toBe('2026-03-10')
    expect(linha[3]).toBe(JSON.stringify(objeto.alocacao))
    expect(linha[4]).toBe('TRUE')
    expect(linha[5]).toBe('')

    const devolta = linhaParaObjeto(header, colunas, linha)

    expect(devolta).toEqual({
      id: 'abc',
      valor: 12345,
      data: '2026-03-10',
      alocacao: objeto.alocacao,
      removida: true,
    })
  })

  it('celula vazia volta como undefined (chave ausente no objeto)', () => {
    expect(linhaParaObjeto(header, colunas, ['abc', '', '', '', '', ''])).toEqual({ id: 'abc' })
  })

  it('boolean falso é gravado como FALSE e volta como false', () => {
    const linha = objetoParaLinha(header, colunas, { removida: false })

    expect(linha[4]).toBe('FALSE')
    expect(linhaParaObjeto(header, colunas, linha)).toEqual({ removida: false })
  })

  it('numero permanece numero (nunca vira string)', () => {
    const linha = objetoParaLinha(header, colunas, { valor: 999 })

    expect(linha[1]).toBe(999)
    expect(typeof linha[1]).toBe('number')
  })

  it('centavos não inteiro lança erro ao gravar', () => {
    expect(() => objetoParaLinha(header, colunas, { valor: 10.5 })).toThrow()
  })

  it('coluna texto nunca interpreta o conteúdo: strings "mágicas" voltam intactas', () => {
    const colunasTexto: ColunaDefinicao[] = [{ nome: 'descricao', tipo: 'texto' }]
    const headerTexto = ['descricao']
    const valoresMagicos = ['[2024]', '{}', 'TRUE', '123', '000142']

    valoresMagicos.forEach((valor) => {
      const linha = objetoParaLinha(headerTexto, colunasTexto, { descricao: valor })
      expect(linha[0]).toBe(valor)
      expect(linhaParaObjeto(headerTexto, colunasTexto, linha)).toEqual({ descricao: valor })
    })
  })

  it('mapeia pelo cabeçalho real, não pela posição declarada em `colunas`', () => {
    // Cabeçalho da planilha com as colunas fora da ordem de `colunas` (ex.:
    // uma coluna nova foi acrescentada no fim por uma versão anterior).
    const headerReal = ['descricao', 'id', 'removida', 'valor', 'data', 'alocacao']
    const linha = ['oi', 'abc', 'TRUE', 50, '2026-01-01', '']

    expect(linhaParaObjeto(headerReal, colunas, linha)).toEqual({
      descricao: 'oi',
      id: 'abc',
      removida: true,
      valor: 50,
      data: '2026-01-01',
    })
  })

  it('coluna do cabeçalho desconhecida em `colunas` é ignorada (não quebra)', () => {
    const headerComExtra = [...header, 'colunaFutura']
    const linha = [...objetoParaLinha(header, colunas, { id: 'abc' }), 'algo']

    expect(linhaParaObjeto(headerComExtra, colunas, linha)).toEqual({ id: 'abc' })
  })

  it('objetoParaLinha grava na ordem do cabeçalho informado (não da declaração)', () => {
    const headerDiferente = ['removida', 'id']
    const colunasDiferentes: ColunaDefinicao[] = [
      { nome: 'id', tipo: 'texto' },
      { nome: 'removida', tipo: 'bool' },
    ]

    const linha = objetoParaLinha(headerDiferente, colunasDiferentes, { id: 'x', removida: true })

    expect(linha).toEqual(['TRUE', 'x'])
  })
})
