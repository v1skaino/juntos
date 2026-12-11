# Task 2 — Login: relatório

**Worktree:** `/Users/lucasviscaino/Desktop/Estudo/juntos/.claude/worktrees/agent-a78ff43e081afd803`
**Branch:** `worktree-agent-a78ff43e081afd803`

## O que foi feito

- O worktree estava 3 commits atrás de `main` (sem o `useCena`, `useReducedMotion`,
  `CenaOndas`, `_app.tsx` com `CenaProvider`). Como o branch não tinha nenhum commit
  próprio divergente, fiz `git merge --ff-only main` para trazer essas dependências antes
  de implementar.
- `src/app/common/login/hook.tsx`: renomeei `isSubmitting` → `isSigningIn` (mesmo
  comportamento: `true` durante `signIn()`, `false` ao terminar/erro). Mantive toda a
  lógica de erro existente (`MissingScopeError`, mensagem genérica).
- `src/app/common/login/page.tsx`: reescrito a partir do protótipo `docs/prototipos/login.html`
  (opção "Maré subindo, depois respira"):
  - `useCena('login')` declarado no topo.
  - `Logo` (`tone="branco"`) + frase "Tudo o que vence, num lugar só. Para vocês dois."
    no terço superior, em branco.
  - Botão marinho "Entrar com Google" (badge branco "G", letra em `text-marinho` — ver
    nota abaixo) e linha "Suas contas ficam no seu Google Drive." em `text-texto-secundario`.
  - Erro do hook aparece abaixo do botão com `role="alert"`, cor `text-destructive`.
  - `isSigningIn`: o botão some e aparece um indicador (`role="status"`, spinner +
    "Entrando…") no lugar.
  - Entrada do conteúdo (logo/frase ~1 s, botão ~1,25 s): fade + subida 12px via
    `animation: aparece …` (novo keyframe em `src/index.css`), aplicada por `style` inline
    (mesmo padrão usado em `cena-ondas.tsx`), só quando `!useReducedMotion()` — com
    `prefers-reduced-motion` tudo aparece direto no estado final, sem motion.
- `src/index.css`: adicionado `@keyframes aparece` (fade + translateY), junto dos
  keyframes das ondas já existentes — único arquivo CSS do projeto, conforme regra.
- **Nota de desvio do protótipo:** o protótipo usa a cor azul do Google (`#4285F4`) na
  letra "G" do badge. As "Global Constraints" da tarefa proíbem qualquer cor fora dos
  tokens da marca (única exceção documentada: `#F3EEEB`/`--secondary`). Troquei a letra
  "G" para `text-marinho` (token da marca) em vez do azul do Google, mantendo o badge
  branco circular. Acho que vale uma validação com quem aprovou o protótipo, caso a
  cor do Google tenha sido uma exceção implícita.

## TDD

RED confirmado antes da implementação (5 testes falhando: 4 em `page.test.tsx` novo +
1 em `hook.test.tsx` para `isSigningIn`), depois GREEN com a implementação acima.

Testes novos/alterados:
- `src/test/app/common/login/hook.test.tsx`: teste novo `isSigningIn fica true enquanto
  o Google responde e volta a false ao terminar`.
- `src/test/app/common/login/page.test.tsx` (novo arquivo): `declara a pose login`,
  `mostra junto$, a frase, o botão e a linha do Drive`, `erro aparece abaixo do botão e a
  pose continua login`, `enquanto entra, o botão some e aparece o indicador de
  carregamento`.

## Verificação

- `npx vitest run --dir src` → **32 arquivos / 120 testes, todos passando**.
- `npx eslint .` → 0 avisos/erros.
- `npx prettier --check .` → OK (um arquivo precisou de `--write` antes de ficar OK).
- `npx tsc -b --noEmit` → OK.
- `npm run build` → OK (`dist/` gerado, PWA incluído).
- Verificação visual via Claude in Chrome: `vite preview` na porta 4175, abertura e
  layout conferidos em largura desktop (1440px). O `resize_window` do Chrome controlado
  pela extensão não teve efeito real no viewport neste ambiente (ficou preso em
  1440×736 mesmo após sucesso reportado da chamada); para validar 360px sem rolagem
  horizontal, forcei `#root`/`body` a 360px via CSS injetado e confirmei
  `rootScrollWidth === 360` (sem overflow) e inspecionei visualmente o resultado —
  logo, frase, botão e linha do Drive cabem sem corte ou quebra inesperada.

## Commit

`feat: tela de login com as ondas` (branch `worktree-agent-a78ff43e081afd803`).
