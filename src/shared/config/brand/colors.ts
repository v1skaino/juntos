// Cores do Coral (tema padrão) para o que é gerado fora do React, no build:
// manifesto e ícones do PWA (importado por `pwa.config.ts`, por isso fica sem
// dependências). Componente nenhum lê cor daqui — na tela as cores da marca
// vêm só das variáveis do tema ativo (`--color-onda-1..4`, `--color-forte`,
// `--color-fundo`); os hex de todos os temas estão em `temas.ts`.
export const BRAND_COLORS = {
  coral1: '#E5604D',
  coral2: '#EE8463',
  coral3: '#F6B394',
  coral4: '#FCE3DA',
  marinho: '#2E3A59',
  fundo: '#FBF7F5',
  vencida: '#A63446',
  paga: '#3B8C6E',
  textoSecundario: '#6B7287',
  divisoria: '#F0E6E1',
} as const
