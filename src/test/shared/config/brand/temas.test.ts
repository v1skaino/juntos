/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { TEMAS } from '@/shared/config/brand/temas'

// O Vitest não processa CSS (nem com `?raw`): lê o arquivo direto do disco.
const css = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8')

describe('TEMAS', () => {
  it('cada tema tem 4 ondas, forte e fundo da tabela da spec', () => {
    expect(TEMAS).toEqual({
      coral: {
        nome: 'Coral',
        onda: ['#E5604D', '#EE8463', '#F6B394', '#FCE3DA'],
        forte: '#2E3A59',
        fundo: '#FBF7F5',
      },
      petroleo: {
        nome: 'Petróleo',
        onda: ['#0F4C5C', '#2A7F8F', '#7FB3BB', '#D3E6E8'],
        forte: '#0F4C5C',
        fundo: '#F5F9FA',
      },
      floresta: {
        nome: 'Verde floresta',
        onda: ['#2F5D3A', '#5E8C5A', '#9BBE92', '#DCE8D6'],
        forte: '#2F5D3A',
        fundo: '#F6F9F4',
      },
      ameixa: {
        nome: 'Ameixa',
        onda: ['#4B2E5C', '#8A5A9E', '#C3A3D1', '#ECE0F1'],
        forte: '#4B2E5C',
        fundo: '#FAF6FB',
      },
      grafite: {
        nome: 'Grafite com lima',
        onda: ['#2B2D33', '#4A4E58', '#A9ADB6', '#E3E4E7'],
        forte: '#2B2D33',
        fundo: '#F7F7F8',
      },
      indigo: {
        nome: 'Índigo',
        onda: ['#2B2F7A', '#4E55C2', '#A7ACE6', '#DFE1F6'],
        forte: '#2B2F7A',
        fundo: '#F6F6FC',
      },
      agua: {
        nome: 'Verde-água',
        onda: ['#2F8E82', '#5BAFA3', '#9FD3CB', '#CFE8E4'],
        forte: '#2F8E82',
        fundo: '#F4FAF9',
      },
    })
  })

  it('index.css define as variáveis de cada tema com os mesmos hex', () => {
    const texto = css.toLowerCase()

    for (const [id, tema] of Object.entries(TEMAS)) {
      const bloco =
        id === 'coral'
          ? (texto.match(/@theme(?: static)? \{([^}]*)\}/)?.[1] ?? '')
          : (texto.match(new RegExp(`:root\\[data-tema=['"]${id}['"]\\] \\{([^}]*)\\}`))?.[1] ?? '')

      tema.onda.forEach((cor, indice) => {
        expect(bloco).toContain(`--color-onda-${indice + 1}: ${cor.toLowerCase()}`)
      })
      expect(bloco).toContain(`--color-forte: ${tema.forte.toLowerCase()}`)
      expect(bloco).toContain(`--color-fundo: ${tema.fundo.toLowerCase()}`)
    }
  })
})
