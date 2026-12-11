# Identidade visual do junto$ — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplicar o manual de marca na base do app: tokens de cor e fonte, componentes `Logo` e `Ondas`, tela de login com a marca, ícones do PWA e seção "Manual de marca" no README.

**Architecture:** As cores e a fonte viram tokens no `@theme` do Tailwind (`src/index.css`), e as variáveis do shadcn apontam para eles. Peças de marca reutilizáveis ficam em `src/shared/components/brand/`. Os ícones do PWA são gerados a partir de um único SVG das ondas.

**Tech Stack:** Tailwind CSS v4, shadcn/ui, `@fontsource-variable/figtree`, vite-plugin-pwa, sharp (já usado no script de ícones), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-11-identidade-visual-design.md`

## Global Constraints

- Paleta exata: Coral 1 `#E5604D`, Coral 2 `#EE8463`, Coral 3 `#F6B394`, Coral 4 `#FCE3DA`, Marinho `#2E3A59`, Fundo `#FBF7F5`, Vencida `#A63446`, Paga `#3B8C6E`, Texto secundário `#6B7287`, Divisória `#F0E6E1`.
- Fonte única: Figtree (`@fontsource-variable/figtree`), sem Google Fonts. Números tabulares globais.
- Logo é o texto `junto$`, todo minúsculo, Figtree negrito; marinho no fundo claro, branco sobre as ondas.
- Ícone do app: só as ondas, sem letra.
- Botões preenchidos; nenhum botão com borda preta. Primary = marinho.
- Ondas: quatro camadas, Coral 1 em cima até Coral 4 embaixo.
- Único arquivo CSS: `src/index.css`. Classes Tailwind; `style={{}}` só para valor dinâmico.
- Sem mascote, sem fundo creme com serifa e terracota, sem vermelho de alarme.
- Textos em pt-BR, tom direto e tranquilo (sem exclamação).
- Demais regras do projeto (exports nomeados, testes em `src/test/` espelhando `src/`, Conventional Commits com `Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>`, nenhuma referência ao projeto de origem da arquitetura) continuam valendo.

## Review Focus

1. **Contraste do logo branco sobre a onda clara** — o texto branco precisa ficar sobre a faixa Coral 1/Coral 2, nunca sobre Coral 3/4. Teste na Task 1 (posição do conteúdo sobre `Ondas`).
2. **Ondas em tela larga (desktop)** — o SVG estica na largura sem distorcer o texto e sem cortar; teste na Task 1 (`preserveAspectRatio="none"` só no SVG, conteúdo fora dele).
3. **Fonte ausente offline** — a Figtree vem do bundle, nunca de `fonts.googleapis.com`; teste na Task 1 (nenhuma referência a googleapis no build).
4. **Ícone maskable cortado no Android** — as ondas precisam preencher toda a área segura; teste na Task 2 (tamanho e fundo do maskable).
5. **Cor de "vencida" confundida com a marca** — `vencida` ≠ qualquer coral; teste na Task 1 (tokens distintos).

---

### Task 1: Tokens, fonte, componentes de marca e tela de login

**Files:**
- Modify: `src/index.css`, `src/main.tsx` (import da fonte), `package.json`
- Create: `src/shared/config/brand/colors.ts`, `src/shared/components/brand/logo.tsx`, `src/shared/components/brand/ondas.tsx`
- Modify: `src/app/common/login/page.tsx`
- Test: `src/test/shared/config/brand/colors.test.ts`, `src/test/shared/components/brand/logo.test.tsx`, `src/test/shared/components/brand/ondas.test.tsx`, `src/test/app/common/login/page.test.tsx`

**Interfaces:**
- Produces:
  - `BRAND_COLORS` (as const) em `@/shared/config/brand/colors` com as chaves `coral1, coral2, coral3, coral4, marinho, fundo, vencida, paga, textoSecundario, divisoria` e os hex da paleta. É a fonte única dos hex usados em SVG (Ondas, ícones); o `@theme` repete os mesmos valores.
  - `Logo({ tone = 'marinho', className }: LogoProps)` — renderiza `junto$`; `tone: 'marinho' | 'branco'`.
  - `Ondas({ height = 220, className }: OndasProps)` — SVG decorativo (`aria-hidden="true"`) com 4 `<path>` na ordem do DOM Coral 4 → Coral 3 → Coral 2 → Coral 1 (a mais clara e mais longa é pintada primeiro, Coral 1 fica por cima, no topo), largura 100%.
  - Classes Tailwind: `bg-coral-1..4`, `text-marinho`, `bg-fundo`, `text-vencida`, `text-paga`, `text-texto-secundario`, `border-divisoria`, `font-sans` = Figtree.

- [ ] **Step 1: Escrever os testes**:
  - `paleta tem os hex do manual` — compara `BRAND_COLORS` com os 10 valores exatos da Global Constraints.
  - `vencida e paga não repetem nenhum tom de coral` — `vencida` e `paga` ∉ `{coral1..4}`.
  - `logo escreve junto$ em minúsculo` — `getByText('junto$')`; tone `branco` aplica `text-white`, padrão aplica `text-marinho`.
  - `ondas desenham quatro camadas na ordem do manual` — 4 `path` cujos `fill`, na ordem do DOM, são coral4, coral3, coral2, coral1; e `aria-hidden="true"`.
  - `login mostra as ondas, o logo branco sobre elas e o botão de entrar` — renderiza a página com `useLoginPage` mockado: há o SVG das ondas, `junto$` com `text-white` dentro do bloco posicionado sobre as ondas, e o botão "Entrar com Google".
- [ ] **Step 2: Rodar** `npx vitest run --dir src` → FAIL.
- [ ] **Step 3: Implementar**:
  - `npm i @fontsource-variable/figtree`; importar em `src/main.tsx`.
  - `src/index.css`: tokens no `@theme` (`--color-coral-1` … `--color-divisoria`, `--font-sans: 'Figtree Variable', system-ui, sans-serif`); variáveis do shadcn: `--background` = fundo, `--foreground` = marinho, `--primary` = marinho, `--primary-foreground` = branco, `--border`/`--input` = divisória, `--ring` = coral 1, `--radius: 1rem`; `body { font-variant-numeric: tabular-nums }`. Remover imports de fontes antigas (Geist) que o preset do shadcn trouxe, e a dependência correspondente.
  - `colors.ts`, `logo.tsx`, `ondas.tsx` conforme Interfaces. `Logo` em `font-bold tracking-tight`.
  - Login: fundo `bg-fundo`; `Ondas` no topo ocupando a largura; `Logo tone="branco"` e uma frase curta em branco posicionados sobre a faixa de Coral 1/2 (topo); abaixo, a frase de apoio em marinho, o botão "Entrar com Google" (shadcn `Button`, primary, largura total no celular, `min-h-11`) e o erro abaixo do botão — mantendo o hook e os textos atuais.
- [ ] **Step 4: Rodar** `npx vitest run --dir src` → PASS; `npm run build` e `grep -r "fonts.googleapis" dist` → nenhum resultado.
- [ ] **Step 5: Conferir no navegador** com `npm run dev` em 360 px e 1280 px: logo legível sobre as ondas, ondas esticam sem cortar o texto. Anexar print ao relatório.
- [ ] **Step 6: Commit** — `feat: tokens da marca, fonte figtree e login com as ondas`.

### Task 2: Ícones do PWA e manual de marca no README

**Files:**
- Create: `public/brand/ondas.svg` (fonte única dos ícones)
- Modify: script de geração de ícones existente (o que gerou os ícones provisórios "J$"; se não estiver versionado, criar `scripts/gerar-icones.mjs` com sharp), `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/maskable-512.png`, `public/apple-touch-icon.png`
- Modify: `pwa.config.ts` (`theme_color: '#E5604D'`, `background_color: '#FBF7F5'`), `index.html` (`<meta name="theme-color" content="#E5604D">`), `src/test/pwa-config.test.ts`
- Modify: `README.md` (nova seção "Manual de marca")

**Interfaces:**
- Consumes: `BRAND_COLORS` (Task 1) para os hex do SVG.

- [ ] **Step 1: Teste** em `src/test/pwa-config.test.ts`: `manifest usa as cores da marca` → `theme_color === '#E5604D'` e `background_color === '#FBF7F5'`.
- [ ] **Step 2: Rodar** → FAIL; **implementar** as cores; **rodar** → PASS.
- [ ] **Step 3: Ícones** — `public/brand/ondas.svg` 1024×1024 com as 4 ondas (Coral 1 no topo até Coral 4, fundo `#FBF7F5` na base), sem texto; gerar 192, 512, apple-touch 180 e maskable 512 (no maskable, as ondas preenchem 100% do quadro, sem margem transparente). Script registrado como `npm run icons`.
- [ ] **Step 4: README** — seção "Manual de marca" logo após a introdução: amostras de cor (tabela com nome, hex, uso e um quadradinho de cor via imagem SVG inline em `public/brand/` ou badge), fonte, logo (`junto$`), ícone (imagem `public/icons/icon-192.png`), ondas, cores de situação, tom de voz com 3 exemplos ("Vence em 4 dias", "Paga por Yasmin", "Marcar como paga") e a lista do que evitar. Apresentação caprichada, em pt-BR.
- [ ] **Step 5: Verificar** `npm run lint && npm run format:check && npm run typecheck && npx vitest run --dir src && npm run build`; conferir `dist/manifest.webmanifest`.
- [ ] **Step 6: Commit** — `feat: icones do app com as ondas e manual de marca no readme`.
