# Task 2: Calendário de fatura — relatório

**Worktree:** `/Users/lucasviscaino/Desktop/Estudo/juntos/.claude/worktrees/agent-a95fa3c1e85014269`
**Branch:** `worktree-agent-a95fa3c1e85014269`

## O que foi feito

- Merge `--ff-only` de `main` (já traz os arquivos do Task 1: `types.ts`, `datas.ts`, `dinheiro.ts`).
- Symlink `node_modules` → raiz do repo (disco cheio).
- TDD: teste RED criado em `src/test/shared/domain/contas/fatura-calendario.test.ts` (import falhava, módulo não existia), depois implementação em `src/shared/domain/contas/fatura-calendario.ts`, GREEN.

## Arquivos

- `src/shared/domain/contas/fatura-calendario.ts` — `faturaDaCompra`, `datasDaFatura`, `faturaSeguinte`.
- `src/test/shared/domain/contas/fatura-calendario.test.ts` — 11 testes cobrindo os casos do brief (fecha 3/vence 10, fecha 25/vence 5, fecha 31/vence 8 com clamping, inverso `datasDaFatura`, `faturaSeguinte` com n positivo/negativo/zero).

## Algoritmo

- `faturaDaCompra`: fechamento do ciclo = dia de fechamento no mês da compra, clampado; se a compra for **antes** desse fechamento, fica nesse ciclo, senão vai para o fechamento do mês seguinte. Vencimento = primeira ocorrência do dia de vencimento **estritamente depois** do fechamento (tenta o mesmo mês do fechamento; se não for depois, usa o mês seguinte). Mês da fatura = mês do vencimento.
- `datasDaFatura` (inverso): vencimento = dia de vencimento no mês dado. Fechamento = dia de fechamento no mesmo mês **se** esse fechamento for antes do vencimento; senão, dia de fechamento do mês anterior.
- `faturaSeguinte(mes, n)` = `somarMeses(mes, n)`.

## Verificações (todas passaram)

- `npx vitest run --dir src`: 39 arquivos, 191 testes — todos passando.
- `npm run lint`: 0 avisos/erros.
- `npm run format:check`: ok.
- `npx tsc -b --noEmit`: ok.
- `npm run build`: ok.

## Commits

- `feat: calendario de fatura do cartao`

## Observações / riscos

- Nenhuma dependência tocada fora de `src/shared/domain/contas/fatura-calendario.ts` e seu teste — sem conflito esperado com o outro worktree paralelo.
- `faturaSeguinte` é um wrapper fino sobre `somarMeses` (mesma semântica: mês da fatura = mês do vencimento, então "fatura seguinte" é só avançar meses).

## Fix round 1 — colisão de fatura com fechamento/vencimento clampados

**Bug encontrado na revisão:** a versão original decidia o mês do vencimento comparando a *data já clampada* do vencimento candidato contra a *data já clampada* do fechamento (`candidato > fechamento ? mesmo mês : mês seguinte`). Com fecha 30/vence 31, abril e maio fecham os dois no dia 30 (abril só tem 30 dias) e o candidato de vencimento "dia 31" também clampava para o dia 30 em ambos os casos — então o teste `candidato > fechamento` dava `false` nos dois meses por razões diferentes (num caso por empate, no outro também por empate), e os dois fechamentos acabavam gerando a mesma fatura de maio. `datasDaFatura` não conseguia inverter isso (dois fechamentos, uma fatura).

**Correção (ruling do controller):** o mês do vencimento agora é decidido pelos **dias configurados**, antes de qualquer clamping: se `diaVencimento > diaFechamento`, vencimento no mesmo mês do fechamento; senão, no mês seguinte. Só depois disso cada data é construída com `diaAjustado`. Isso torna mês do fechamento ↔ mês da fatura uma bijeção, então `datasDaFatura` simplesmente usa a regra inversa (mesmo mês ou mês anterior) para achar o mês do fechamento a partir do mês do vencimento. A regra de "em qual fatura cai a compra" (antes do fechamento → esse ciclo; no dia ou depois → ciclo seguinte, com o próprio dia de fechamento clampado) não mudou.

**Novos testes** em `src/test/shared/domain/contas/fatura-calendario.test.ts`:
- `fecha 30, vence 31`: compras 15/04/2026 e 15/05/2026 caem em faturas diferentes (`2026-04` fechamento/vencimento `2026-04-30`; `2026-05` fechamento `2026-05-30`/vencimento `2026-05-31`).
- `fecha 10, vence 10` (vencimento ≤ fechamento): vencimento cai no mês seguinte ao fechamento.
- Propriedade de ida e volta: para cada mês de 2026-01 a 2028-12 e 6 configs de cartão (`3/10`, `25/5`, `31/8`, `30/31`, `10/10`, `28/1`), uma compra um dia antes do fechamento daquele mês passa por `faturaDaCompra` e depois por `datasDaFatura(mes)`, e as datas voltam iguais (216 casos).
- Sem colisão entre fechamentos consecutivos: para os mesmos meses/configs, o mês da fatura de um fechamento nunca é igual ao do fechamento do mês seguinte (210 casos).

**Verificações (todas passaram):**
- `npx vitest run --dir src`: 39 arquivos, 619 testes.
- `npm run lint`: 0 avisos/erros.
- `npm run format:check`: ok.
- `npx tsc -b --noEmit`: ok.
- `npm run build`: ok.

**Commit:** `fix: mes da fatura pelos dias configurados, sem colisao`
