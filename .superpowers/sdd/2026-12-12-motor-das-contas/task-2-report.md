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
