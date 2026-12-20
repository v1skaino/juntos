import type { Tema } from '@/shared/domain/contas/types'

export type DefinicaoTema = {
  nome: string
  // Onda 1 (topo, a mais escura) até Onda 4 (a mais clara)
  onda: [string, string, string, string]
  // botões principais e texto forte
  forte: string
  // fundo das telas: o off-white da prévia aprovada de cada tema
  fundo: string
}

// Tabela "Temas de cor" de `docs/superpowers/specs/2026-12-11-identidade-visual-design.md`.
// Os mesmos hex estão em `src/index.css` (`@theme` para o Coral e um bloco
// `:root[data-tema="…"]` para cada outro): os componentes leem só as
// variáveis CSS; estes valores servem às prévias da Aparência e ao que é
// gerado no build (PWA).
export const TEMAS: Record<Tema, DefinicaoTema> = {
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
}

export const TEMA_PADRAO: Tema = 'coral'

// Ordem em que a Aparência mostra os temas (a da tabela da spec).
export const ORDEM_DOS_TEMAS: Tema[] = [
  'coral',
  'petroleo',
  'floresta',
  'ameixa',
  'grafite',
  'indigo',
  'agua',
]
