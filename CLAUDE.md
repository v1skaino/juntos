# Junto$ — regras do projeto

PWA de contas do casal (Vite + React 19 + TypeScript + Tailwind v4 + Vitest), com a
planilha do Google do próprio casal como banco. Leia o README (manual de marca e regras
das contas) antes de mexer em tela.

## Estrutura

- Cada tela é uma pasta em `src/app/` com `page.tsx` (só o visual) e `hook.tsx` (estado,
  dados e ações). Peças que só a tela usa ficam na pasta dela.
- Peças usadas por mais de uma tela: `src/shared/components/contas/` e `src/shared/hooks/`.
  Antes de criar uma, veja se já existe em `docs/referencia/componentes.md`.
- Domínio puro (sem React, sem rede) em `src/shared/domain/contas/`: todo número da tela
  (saldo, fatura, limite, juros, dívidas, notas) vem de lá. A tela nunca recalcula dinheiro.
- Toda gravação passa por `useContas().acoes` (comandos em
  `src/shared/domain/contas/comandos/`, documentados em `docs/referencia/comandos.md`).
- Exports nomeados, nunca `default`.

## Testes

- Testes em `src/test/`, espelhando o caminho de `src/` (`src/app/x/page.tsx` →
  `src/test/app/x/page.test.tsx`).
- Vitest sem globals: importe `describe`, `it`, `expect`, `vi` de `vitest`.
- Telas das contas testam com `renderComContas` (`src/test/helpers/render-com-contas.tsx`).
- TDD quando for comportamento: o teste falha primeiro.
- Antes de commitar: `npx vitest run --dir src`, `npx eslint src --quiet`,
  `npx tsc -b --noEmit` e `npm run build`.

## Regras de código

- Cores só pelos tokens do tema (`onda-1..4`, `forte`, `fundo`, `vencida`, `paga`,
  `texto-secundario`, `divisoria`); nada de hex nas telas. Fonte Figtree, peso máximo 600.
- Dinheiro em centavos inteiros do começo ao fim; mostrar só com `formatarReais`.
- Datas `YYYY-MM-DD`, meses `YYYY-MM`. "Hoje" é sempre parâmetro das funções do domínio;
  nas telas vem de `hojeLocal()`.
- Textos em pt-BR, iguais aos protótipos de `docs/prototipos/`.

## Documentação

- Mudou ou criou uma peça compartilhada: atualize `docs/referencia/componentes.md`.
- Mudou um comando ou o domínio: atualize `docs/referencia/comandos.md`.

## Commits e deploy

- Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`, `test:`), em
  pt-BR; o commitlint confere.
- Push na `main` só verifica. O site só muda quando uma release é publicada
  (`gh release create vX.Y.Z`); ver "Como publicar uma versão" no README.
- Nenhuma referência a outro projeto ou empresa no código, nos commits ou na doc.
