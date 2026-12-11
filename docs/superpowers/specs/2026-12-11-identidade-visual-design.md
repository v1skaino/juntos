# Identidade visual do junto$ — design

Data: 2026-12-11
Escopo: manual de marca e sua aplicação na base do app. A tela inicial e as demais telas
de produto serão prototipadas depois, com os requisitos de contas definidos.

## Intenção

O casal quer abrir o app e sentir **tranquilidade e controle sem estresse**: algo leve,
em tema claro, objetivo, mas sem cara de "feito por IA" e sem ser seco demais.

## Decisões (do Lucas)

- **Sem mascote.** (Cofrinho testado e descartado.)
- **Assinatura visual: ondas em camadas.** Quatro ondas sobrepostas no topo das telas,
  do tom mais forte (em cima) ao mais claro (embaixo).
- **Paleta Coral:**

  | Nome | Hex | Uso |
  |---|---|---|
  | Coral 1 | `#E5604D` | onda de cima, cor principal da marca |
  | Coral 2 | `#EE8463` | segunda onda |
  | Coral 3 | `#F6B394` | terceira onda |
  | Coral 4 | `#FCE3DA` | onda de baixo, fundos suaves |
  | Marinho | `#2E3A59` | texto, botões principais |
  | Fundo | `#FBF7F5` | fundo das telas |

- **Fonte: Figtree**, uma família só, números tabulares (alinhados em coluna).
- **Botões preenchidos**, nunca com borda preta.
- **Logo: `junto$`** — tudo minúsculo, Figtree negrito, em marinho (em branco sobre as
  ondas).
- **Ícone do app: só as ondas**, sem letra.
- **Tela inicial:** fica para prototipar depois.

## Propostas do Claudio (aceitas sem objeção)

- **Cores de situação**, distintas do coral da marca: **Vencida `#A63446`** (vinho) e
  **Paga `#3B8C6E`** (verde). Texto secundário `#6B7287`; divisórias `#F0E6E1`.
- **Tom de voz:** direto e tranquilo. Diz o que acontece ("Vence em 4 dias", "Paga por
  Yasmin", "Marcar como paga"). Sem alarme, sem exclamação, sem gracinha. Conta vencida
  é informada com clareza, nunca com susto.

## Anti-metas (o que foi rejeitado)

- Mascote; fundo creme com título serifado e terracota; tela feita de cartõezinhos
  iguais; botão com borda preta; minimalismo seco; vermelho de alarme para atraso.

## Abordagens para aplicar a marca

| Abordagem | Prós | Contras |
|---|---|---|
| **Tokens no Tailwind + fonte instalada no projeto + ícones gerados de um SVG (escolhida)** | Uma fonte de verdade para cores e tipografia; fonte funciona offline no PWA e sem chamar o Google Fonts; ícones sempre iguais ao SVG da marca | Pequeno trabalho de geração de ícones |
| Fonte pelo Google Fonts | Zero instalação | Depende de rede, chama servidor de terceiro a cada abertura |
| Só documentar no README, aplicar depois tela a tela | Nada muda agora | Cada tela reinventa cores; drift garantido |

## Como fica no código

- `src/index.css` `@theme`: as cores acima como tokens (`coral-1..4`, `marinho`, `fundo`,
  `vencida`, `paga`, `texto-secundario`, `divisoria`) e `--font-sans: 'Figtree Variable'`.
  As variáveis do shadcn (`--primary`, `--background`, `--foreground`, `--border`,
  `--ring`, `--radius`) passam a apontar para a marca (primary = marinho).
- Fonte via `@fontsource-variable/figtree` (instalada no projeto); `font-variant-numeric:
  tabular-nums` global.
- `src/shared/components/brand/`: `Logo` (`junto$`, prop `tone="marinho" | "branco"`) e
  `Ondas` (SVG das quatro ondas, ocupa a largura, altura configurável).
- Ícones do PWA (`public/icons/*`, `apple-touch-icon.png`, maskable) regerados a partir do
  SVG "só ondas"; `theme_color` do manifest e `<meta name="theme-color">` = `#E5604D`;
  `background_color` = `#FBF7F5`.
- Tela de login passa a usar as ondas + logo `junto$` (sem protótipo novo: é a aplicação
  direta das peças aprovadas; o layout continua o atual).
- README ganha a seção **Manual de marca** com tudo acima, apresentado com amostras.

## Deixado para quem construir

- Geração dos PNGs a partir do SVG (script existente do PWA ou novo).
- Raio exato dos cantos (sugestão: 16 px em botões, 20 px em superfícies).
