# Motor das contas — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Toda a lógica das contas (faturas, parcelas, pagamentos, saldo, resumo, dívidas, empresa) como funções puras testadas, a planilha v2 que guarda regras e acontecimentos, e um provider que carrega os dados e expõe ações — sem telas.

**Architecture:** "Regras + acontecimentos": a planilha guarda regras (cartões, contas, recebimentos, empresas…) e eventos (pagamentos, ajustes, movimentos de dívida…); o domínio em `src/shared/domain/contas/` é puro (sem React, sem rede) e calcula ocorrências, faturas e resumos a partir de um objeto `DadosContas` em memória. A camada `src/shared/service/contas/` lê/grava abas da planilha pela Sheets API; o `ContasProvider` junta as duas.

**Tech Stack:** TypeScript, Vitest, Sheets API v4 via `googleFetch` existente.

**Spec:** `docs/superpowers/specs/2026-12-11-contas-design.md` (aprovado). Protótipos em `docs/prototipos/` só como contexto (telas são o plano seguinte).

## Global Constraints

- Dinheiro sempre em **centavos inteiros** (`number`), nunca float. Datas `YYYY-MM-DD` (string), meses `YYYY-MM`.
- "Hoje" é sempre parâmetro (`hoje: string`), nunca `new Date()` dentro do domínio.
- Domínio (`src/shared/domain/contas/`) não importa React, serviços nem `environment`.
- Dono de gasto/entrada: e-mail de uma pessoa do casal ou `'junto'`.
- Regras de negócio exatamente como na spec, em especial:
  - Fatura identificada pelo **mês do vencimento**; compra **no dia do fechamento ou depois** cai na fatura seguinte; vencimento no mesmo mês do fechamento se `diaVencimento > diaFechamento`, senão no mês seguinte (dias ajustados ao fim do mês) — cada fechamento tem fatura própria.
  - Sem cartão: data padrão **dia 10 do mês seguinte** (a UI preenche; o domínio só recebe a data).
  - Parcelada: total ÷ parcelas, **centavos que sobram na primeira**; parcelas no mesmo dia dos meses seguintes (dia ajustado ao fim do mês quando não existe).
  - Pagar a mais = juros; a menos = desconto (só fora de cartão). Fatura: valor pago nunca menor que o total.
  - Pagar com cartão: parcela original vale **zero no saldo**; juros = total no cartão − valor da parcela, **só marcação**, no mês da ação.
  - Ajuste de fatura ≥ soma lançada; diferença "Outros" (dono = dono do cartão) ou "Juros e encargos"; lançamentos posteriores reduzem a diferença até zero.
  - Saldo do mês por **mês do pagamento** (caixa); categorias e críticas por **mês de vencimento** (competência). Crítica: > **20%** acima da média dos **3 meses anteriores**.
  - Empréstimos ("Emprestado para"): ocupam limite; não contam em "quem gastou"/categorias do casal (categoria **Emprestado**); devoluções voltam ao saldo mas não entram nos relatórios de entradas; acerto entre o casal não mexe no saldo.
  - Conta por pessoa: itens **com data** e **sem data**; devolução quita primeiro o com data do mês, o resto abate o sem data (ou divisão escolhida).
- Nada anterior a `config.dataInicio` fica atrasado nem ocupa limite.
- Regras do projeto valem (exports nomeados, testes em `src/test/` espelhando `src/`, Vitest sem globals, Conventional Commits com `Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>`).

## Review Focus

1. **Fim de mês**: dia 31 / 29-31 em fevereiro e cartões que fecham dia 31 → datas ajustadas ao último dia, nunca "pulam" mês. Teste na Task 2.
2. **Arredondamento**: R$ 100,00 em 3x → 33,34 + 33,33 + 33,33; soma sempre igual ao total. Teste na Task 3.
3. **Contar duas vezes**: compra no cartão + pagamento da fatura; pagar com cartão + fatura; abatimento + aumento de dívida → cada real sai do saldo uma única vez. Teste na Task 6.
4. **Fatura paga e depois um lançamento esquecido** → conta como paga, reduz "Outros", não vira desconto. Teste na Task 4.
5. **Escritas simultâneas** (os dois salvando ao mesmo tempo) → ninguém perde dado: inserir é sempre `append`; atualizar procura a linha pelo id no momento de gravar. Teste na Task 9.

---

### Task 1: Tipos do domínio e utilitários de data e dinheiro

**Files:** Create `src/shared/domain/contas/types.ts`, `src/shared/domain/contas/datas.ts`, `src/shared/domain/contas/dinheiro.ts`. Test: `src/test/shared/domain/contas/datas.test.ts`, `dinheiro.test.ts`.

**Interfaces — Produces** (`types.ts`, todos com `id: string`, `criadoEm: string`, `criadoPor: string` e `apagadoEm?: string`, exceto `Config`):
- `type Centavos = number; type Mes = string; type Data = string; type Dono = string /* e-mail */ | 'junto'`
- `Config { saldoInicial: Centavos; dataInicio: Data }`
- `Pessoa { nome: string; arquivadaEm?: Data }` (pessoa de fora; as do casal são e-mails)
- `Categoria { nome: string; tipo: 'gasto' | 'entrada'; escondida: boolean; fixa?: 'emprestado' | 'dividas' | 'impostos' | 'outros' }`
- `Cartao { apelido; cor; final4?; dono: string; diaFechamento: number; diaVencimento: number; limite: Centavos; arquivadoEm?: Data }`
- `Conta { descricao; tipo: 'avista' | 'parcelada' | 'assinatura'; valorTotal: Centavos; parcelas: number; valoresParcelas?: Centavos[]; jaPagas: number; data: Data /* compra (com cartão) ou 1º vencimento */; cartaoId?: string; dono: Dono; categoriaId: string; emprestadoPara?: string /* pessoaId ou e-mail do casal */; ateMes?: Mes /* fim da regra (cancelamento ou divisão "esta e as próximas") */; origemId?: string; empresaId?: string; ehAjuste?: 'outros' | 'juros' }`
- `ExcecaoParcela { contaId; indice: number; valor?: Centavos; vencimento?: Data; mesFatura?: Mes; removida?: boolean }`
- `Pagamento { alvo: { tipo: 'parcela'; contaId: string; indice: number } | { tipo: 'fatura'; cartaoId: string; mes: Mes } | { tipo: 'recebimento'; recebimentoId: string; mes: Mes }; valor: Centavos; data: Data; quem: string; viaCartaoContaId?: string; jurosMarcados?: Centavos }`
- `AjusteFatura { cartaoId; mes: Mes; valorBanco: Centavos; tipo: 'outros' | 'juros' }`
- `Entrada { descricao; valor: Centavos; data: Data; dono: Dono; categoriaId; empresaId?; numeroNota?; recebimentoId?; mesRecebimento?: Mes }`
- `Recebimento { descricao; valor: Centavos; dia: number; dono: Dono; categoriaId; empresaId?; desdeMes: Mes; pausadoDesde?: Mes; encerradoDesde?: Mes }`
- `MovimentoDivida { pessoaId: string /* id de Pessoa ou e-mail do casal */; sentido: 'devemos' | 'devem'; tipo: 'emprestimo' | 'abatimento'; valor: Centavos; data: Data; descricao: string; credor: string /* e-mail de quem do casal deve/recebe */; parcelas?: number /* empréstimo parcelado combinado */; primeiroVencimento?: Data; alocacao?: { semData: Centavos; comData: { contaId: string; indice: number; valor: Centavos }[] } }`
- `Empresa { nome; dono: string; cnpj?; dasValor: Centavos; dasDia: number; dasDesde: Mes; limiteAnual?: Centavos }`
- `EntregaDasn { empresaId; ano: number; entregueEm: Data }`
- `DadosContas { config: Config; pessoas; categorias; cartoes; contas; excecoes; pagamentos; ajustesFatura; entradas; recebimentos; movimentosDivida; empresas; entregasDasn }` (arrays; itens com `apagadoEm` são ignorados por todas as funções)
- `datas.ts`: `diaAjustado(ano: number, mes1a12: number, dia: number): Data`, `somarMeses(m: Mes, n: number): Mes`, `mesDe(d: Data): Mes`, `compararDatas(a, b): number`, `ultimosMeses(m: Mes, n: number): Mes[]` (anteriores, sem incluir `m`).
- `dinheiro.ts`: `dividirEmParcelas(total: Centavos, n: number): Centavos[]` (resto na primeira), `formatarReais(c: Centavos): string` → `"R$ 1.234,56"`.

- [ ] **Step 1: Testes** — `diaAjustado ajusta 31 de fevereiro para 28 e 29 em ano bissexto`; `somarMeses atravessa o ano` (`'2026-12' + 1 = '2027-01'`, `'2027-01' − 2 = '2026-11'`); `dividirEmParcelas(10000, 3)` → `[3334, 3333, 3333]` e soma 10000; `formatarReais(123456)` → `'R$ 1.234,56'`; `formatarReais(-5000)` → `'− R$ 50,00'`.
- [ ] **Step 2–4:** RED, implementar, GREEN (`npx vitest run --dir src`).
- [ ] **Step 5: Commit** — `feat: tipos e utilitarios do motor das contas`.

### Task 2: Calendário de fatura

**Files:** Create `src/shared/domain/contas/fatura-calendario.ts`. Test: `src/test/shared/domain/contas/fatura-calendario.test.ts`.

**Interfaces:** Consumes Task 1. Produces:
- `faturaDaCompra(dataCompra: Data, cartao: Pick<Cartao,'diaFechamento'|'diaVencimento'>): { mes: Mes; fechamento: Data; vencimento: Data }`
- `datasDaFatura(mes: Mes, cartao): { fechamento: Data; vencimento: Data }` (inverso: a fatura cujo vencimento cai em `mes`)
- `faturaSeguinte(mes: Mes, n: number): Mes`

- [ ] **Step 1: Testes** (fecha 3, vence 10): compra 02/12/2026 → `{ mes: '2026-12', fechamento: '2026-12-03', vencimento: '2026-12-10' }`; compra 03/12/2026 (dia do fechamento) → mês `'2027-01'`; 11/12/2026 → `'2027-01'`, vencimento `'2027-01-10'`. (fecha 25, vence 5): 20/12/2026 → fechamento `'2026-12-25'`, vencimento `'2027-01-05'`, mês `'2027-01'`; 25/12/2026 → mês `'2027-02'`. (fecha 31, vence 8): 15/02/2027 → fechamento `'2027-02-28'`, vencimento `'2027-03-08'`. `datasDaFatura('2027-01', fecha 25 vence 5)` → `{ fechamento: '2026-12-25', vencimento: '2027-01-05' }`.
- [ ] **Step 2–4:** RED, implementar, GREEN.
- [ ] **Step 5: Commit** — `feat: calendario de fatura do cartao`.

### Task 3: Ocorrências (parcelas, assinaturas, recebimentos, DAS) e edição de regras

**Files:** Create `src/shared/domain/contas/ocorrencias.ts`, `src/shared/domain/contas/editar-regra.ts`. Test: `ocorrencias.test.ts`, `editar-regra.test.ts`.

**Interfaces:** Consumes Tasks 1–2. Produces:
- `type Parcela = { contaId; indice: number /* 1..n */; total: number | null /* null = assinatura */; valor: Centavos; vencimento: Data; mesCompetencia: Mes; cartaoId?: string; mesFatura?: Mes; anteriorAoInicio: boolean /* jaPagas ou antes de config.dataInicio */ }`
- `parcelasDaConta(conta: Conta, dados: DadosContas, ateMes: Mes): Parcela[]` — com cartão: 1ª na fatura de `faturaDaCompra(conta.data)`, seguintes nas faturas seguintes, `vencimento` = vencimento da fatura, `mesCompetencia = mesFatura`; sem cartão: 1ª em `conta.data`, seguintes no mesmo dia (ajustado). Valores: `valoresParcelas` se houver, senão `dividirEmParcelas`; assinatura: `valorTotal` todo mês, sem fim, até `ateMes` da regra e do parâmetro. Aplica `ExcecaoParcela` (valor, vencimento, mesFatura, removida).
- `ocorrenciasDoMes(dados, mes: Mes): Parcela[]` (todas as contas, inclusive DAS gerado por empresa como assinatura virtual `contaId = 'das:' + empresaId`, categoria fixa `impostos`, dono = dono da empresa).
- `recebimentosDoMes(dados, mes): { recebimento: Recebimento; vencimento: Data; entrada?: Entrada }[]` (respeita `desdeMes`, `pausadoDesde`, `encerradoDesde`).
- `editarRegra(dados, contaId, indice: number, mudancas: Partial<Conta>, escopo: 'este' | 'proximos' | 'todos', agora: { id: () => string; hoje: Data; quem: string }): { inserir: Partial<DadosContas>; atualizar: { aba: keyof DadosContas; id: string; campos: object }[] }` — `este` = `ExcecaoParcela`; `proximos` = encerra a regra (`ateMes` = mês anterior ao da parcela) e cria nova regra com `origemId`, mesma série a partir do índice; `todos` = atualiza a regra (pagamentos nunca mudam).

- [ ] **Step 1: Testes** — `parcelada de R$ 100 em 3x no cartão fecha 3 vence 10 comprada 11/12 cai em jan, fev e mar com 3334/3333/3333`; `sem cartão, 1ª em 31/01 e seguintes em 28/02 e 31/03`; `assinatura gera um mês por vez até o fim da regra`; `jaPagas 4 de 10 marca 1–4 como anteriorAoInicio`; `parcela antes de dataInicio é anteriorAoInicio`; `exceção de valor só muda aquela parcela`; `exceção removida some da lista`; `DAS da empresa aparece todo mês desde dasDesde`; `recebimento pausado não aparece depois da pausa`; `editar este mês cria exceção`; `editar este e os próximos encerra a regra no mês anterior e cria regra nova`; `editar todos muda o nome em todas e mantém pagamentos`.
- [ ] **Step 2–4:** RED, implementar, GREEN.
- [ ] **Step 5: Commit** — `feat: ocorrencias de contas, assinaturas, recebimentos e edicao de regras`.

### Task 4: Faturas e limite

**Files:** Create `src/shared/domain/contas/faturas.ts`. Test: `faturas.test.ts`.

**Interfaces:** Consumes Tasks 1–3. Produces:
- `type ItemFatura = Parcela & { conta: Conta; tipoItem: 'compra' | 'estorno' | 'ajuste' }` (estorno = valor negativo)
- `faturaDoMes(dados, cartaoId, mes: Mes, hoje: Data): { mes; fechamento; vencimento; itens: ItemFatura[]; somaLancada: Centavos; ajuste?: { tipo: 'outros' | 'juros'; valor: Centavos }; total: Centavos; status: 'aberta' | 'fechada' | 'vencida' | 'paga'; pagamento?: Pagamento; juros: Centavos; porDono: Record<string, Centavos>; porEmprestimo: Record<string, Centavos> }` — `ajuste.valor = max(0, valorBanco − somaLancada)`; `total = max(valorBanco, somaLancada)`; `juros` = (valor pago − total, se > 0) + ajuste do tipo `juros`.
- `limiteDoCartao(dados, cartaoId, hoje): { limite: Centavos; usado: Centavos; disponivel: Centavos; emprestadoPorPessoa: Record<string, Centavos> }` — usado = parcelas não pagas (de faturas sem pagamento), exceto `anteriorAoInicio`.
- `validarPagamentoFatura(total: Centavos, valor: Centavos): { ok: true } | { ok: false; mensagem: string }` — menor que o total → `'O valor pago não pode ser menor que o total da fatura (R$ X).'`.
- `validarAjuste(somaLancada, valorBanco)` → menor → `'O valor não pode ser menor que o que já foi lançado (R$ X).'`.

- [ ] **Step 1: Testes** — `status aberta antes do fechamento, fechada até o vencimento, vencida depois, paga com pagamento`; `ajuste de R$ 9.000 sobre R$ 5.000 lançados cria Outros de R$ 4.000`; `lançar compra de R$ 1.000 depois do ajuste reduz Outros para R$ 3.000 e o total continua R$ 9.000`; `lançamentos acima do ajuste zeram Outros e o total vira a soma`; `ajuste do tipo juros entra em juros da fatura`; `fatura paga e compra lançada depois: continua paga e não gera desconto`; `estorno reduz o total`; `limite: compra de R$ 3.000 em 10x ocupa R$ 3.000 e libera R$ 300 por fatura paga`; `emprestado para Mãe aparece em emprestadoPorPessoa`; `pagar fatura abaixo do total é recusado com a mensagem`.
- [ ] **Step 2–4:** RED, implementar, GREEN.
- [ ] **Step 5: Commit** — `feat: faturas, ajuste e limite do cartao`.

### Task 5: Pagamentos e pagar com cartão

**Files:** Create `src/shared/domain/contas/pagamentos.ts`. Test: `pagamentos.test.ts`.

**Interfaces:** Consumes Tasks 1–4. Produces:
- `estadoDaParcela(parcela: Parcela, dados, hoje): { status: 'aberta' | 'vencida' | 'paga' | 'paga-via-cartao'; pagamento?: Pagamento; juros: Centavos; desconto: Centavos }` — parcela de cartão segue o status da fatura.
- `jurosEDesconto(previsto: Centavos, pago: Centavos): { juros: Centavos; desconto: Centavos }`
- `planoPagarComCartao(parcela: Parcela, conta: Conta, opcoes: { cartaoId: string; vezes: number; totalNoCartao: Centavos; data: Data }, agora): { conta: Conta /* "{descricao} (pago com cartão)", mesma categoria e dono */; pagamento: Pagamento /* valor 0, viaCartaoContaId, jurosMarcados */; juros: Centavos }`
- `desmarcarPagamento(dados, pagamentoId, agora): { atualizar: …[] }` — apaga o pagamento e, se `viaCartaoContaId`, apaga a conta gerada.

- [ ] **Step 1: Testes** — `pagou R$ 250 numa conta de R$ 241 → juros 900`; `pagou R$ 230 → desconto 1100`; `conta sem pagamento depois do vencimento fica vencida`; `pagar armário de R$ 1.000 com cartão em 3x total R$ 1.080 gera compra de 108000 em 3 parcelas de 36000 e juros 8000`; `total igual ao valor não gera juros`; `parcela paga via cartão tem status paga-via-cartao`; `desmarcar pagamento via cartão apaga a compra gerada`.
- [ ] **Step 2–4:** RED, implementar, GREEN.
- [ ] **Step 5: Commit** — `feat: pagamentos, juros, desconto e pagar com cartao`.

### Task 6: Resumo do mês

**Files:** Create `src/shared/domain/contas/resumo.ts`. Test: `resumo.test.ts`.

**Interfaces:** Consumes Tasks 1–5 e 7. Produces:
- `type Visao = 'casal' | 'junto' | string /* e-mail */`
- `resumoDoMes(dados, mes: Mes, visao: Visao, hoje: Data): { entrou: Centavos; saiu: Centavos; saldoMes: Centavos; saldoAcumulado?: Centavos /* só casal */; quemGastou: Record<string, Centavos>; porCategoria: { categoriaId: string; valor: Centavos }[]; juros: { mes: Centavos; ano: Centavos }; criticas: { tipo: 'conta' | 'categoria'; id: string; valor: Centavos; media: Centavos; percentual: number }[]; atencao: { tipo: 'conta-vencida' | 'fatura-vencida' | 'recebimento-atrasado' | 'devolucao-atrasada' | 'dasn-pendente'; id: string; valor: Centavos; desde: Data }[]; historico: { mes: Mes; saldoMes: Centavos }[] /* 6 meses */ }`
- Caixa (saldo): **sai** = pagamentos de parcelas fora de cartão no mês (valor pago) + pagamentos de fatura no mês + abatimentos `devemos` no mês; **entra** = entradas do mês + devoluções recebidas (`abatimento` com `sentido: 'devem'`). Pagamento via cartão vale 0. Aumentos de dívida e acertos entre o casal: 0.
- Competência (categorias, quem gastou, críticas): parcelas com `mesCompetencia = mes`, **exceto** categoria `emprestado`; dono decide "quem gastou". Visão pessoa: entradas e gastos daquele dono; `junto`: só gastos `junto`.
- Críticas: assinaturas/recebimentos com valor do mês > 1,2 × média dos 3 meses anteriores; categorias idem.
- `saldoAcumulado(dados, ateMes)` = `config.saldoInicial` + soma dos `saldoMes` desde `mesDe(config.dataInicio)`.

- [ ] **Step 1: Testes** — `compra no cartão não sai do saldo no mês da compra, só quando a fatura é paga`; `pagar com cartão não conta duas vezes: parcela original 0, sai quando as faturas são pagas`; `juros do mês somam pagos a mais, ajustes de juros e juros marcados de pagar com cartão`; `abatimento sai do saldo, aumento de dívida não`; `devolução da mãe entra no saldo mas não em porCategoria de entradas`; `compra emprestada não aparece em quemGastou nem porCategoria`; `visão Lucas mostra só entradas e gastos do Lucas`; `visão junto só gastos junto`; `luz 34% acima da média de 3 meses vira crítica e 15% não`; `saldo acumulado parte do saldo inicial`; `DASN do ano anterior não entregue aparece em atenção a partir de janeiro`.
- [ ] **Step 2–4:** RED, implementar, GREEN.
- [ ] **Step 5: Commit** — `feat: resumo do mes com saldo, criticas, juros e visoes`.

### Task 7: Contas por pessoa (dívidas e empréstimos)

**Files:** Create `src/shared/domain/contas/pessoas.ts`. Test: `pessoas.test.ts`.

**Interfaces:** Consumes Tasks 1–4. Produces:
- `contasPorPessoa(dados, mes: Mes, hoje: Data): { pessoaId: string; sentido: 'devemos' | 'devem'; credor: string; total: Centavos; esteMes: Centavos; semData: Centavos; atrasado: Centavos; quitada: boolean; itensComData: (Parcela & { pago: Centavos })[]; movimentos: MovimentoDivida[] }[]` — com data = parcelas de contas com `emprestadoPara` (sentido `devem`, credor = dono do cartão ou da conta) **e** movimentos `emprestimo` com `parcelas` (divididos com `dividirEmParcelas`, a partir de `primeiroVencimento`, mesmo dia nos meses seguintes; `contaId` = id do movimento); sem data = movimentos `emprestimo` − abatimentos alocados ao sem data.
- `alocarDevolucao(conta: ReturnType<typeof contasPorPessoa>[number], valor: Centavos, mes: Mes, escolha?: { semData: Centavos; comData: { contaId; indice; valor }[] }): MovimentoDivida['alocacao']` — padrão: primeiro parcelas com data do mês (mais antigas primeiro), resto no sem data.

- [ ] **Step 1: Testes** — `Mãe deve 1000: geladeira 300 este mês + 700 sem data`; `devolução de 500 quita a parcela do mês e abate 200 do sem data`; `devolução de 100 deixa 200 da parcela em aberto e vira atrasado depois do vencimento`; `escolha manual abate só o sem data`; `dívida com o Pai cumulativa: 500 + 600 − 200 = 900`; `zerou vira quitada`; `Lucas deve à Yasmin quando marcou Emprestado para Lucas no cartão dela`; `empréstimo de R$ 500 em 3x a partir de 10/01 gera 16668/16666/16666 com data em jan, fev e mar`.
- [ ] **Step 2–4:** RED, implementar, GREEN.
- [ ] **Step 5: Commit** — `feat: contas por pessoa com itens com e sem data`.

### Task 8: Empresa, notas e DAS

**Files:** Create `src/shared/domain/contas/empresa.ts`. Test: `empresa.test.ts`.

**Interfaces:** Consumes Tasks 1–5. Produces:
- `notasDoAno(dados, empresaId, ano: number): { porMes: { mes: Mes; valor: Centavos }[] /* 12 */; total: Centavos; media: Centavos; percentualLimite?: number }` — entradas com `empresaId` (inclui entradas geradas por "Recebi").
- `dasDoAno(dados, empresaId, ano, hoje): { mes: Mes; status: 'pago' | 'pago-com-juros' | 'aberto' | 'vencido' | 'futuro' | 'antes-da-empresa' }[]`, `impostosDoAno(...): { pago: Centavos; juros: Centavos }`
- `dasnPendentes(dados, hoje): { empresaId; ano: number }[]` — ano anterior sem `EntregaDasn`, a partir de 1º de janeiro.

- [ ] **Step 1: Testes** — `notas somam por mês e no ano e calculam % do limite`; `entrada sem nota não entra`; `DAS pago com R$ 83,20 vira pago-com-juros e soma 320 de juros`; `DAS do mês atual antes do dia 20 é aberto e depois é vencido`; `DASN 2026 pendente a partir de 2027-01-01 até ser marcada`.
- [ ] **Step 2–4:** RED, implementar, GREEN.
- [ ] **Step 5: Commit** — `feat: notas, das e dasn da empresa`.

### Task 9: Planilha v2 (abas, leitura, gravação e migração)

**Files:** Create `src/shared/service/contas/abas.ts` (nomes e colunas), `src/shared/service/contas/linhas.ts` (objeto ⇄ linha), `src/shared/service/contas/service.ts`, `src/shared/service/contas/migracao.ts`; Modify `src/shared/config/google/app-file.ts` (`APP_MARK.schemaVersion = '2'`). Test: `src/test/shared/service/contas/linhas.test.ts`, `service.test.ts`, `migracao.test.ts`.

**Interfaces:** Consumes Task 1 types, `googleFetch`, `driveService`. Produces:
- `ABAS`: uma aba por coleção de `DadosContas` (`config`, `pessoas`, `categorias`, `cartoes`, `contas`, `excecoes`, `pagamentos`, `ajustesFatura`, `entradas`, `recebimentos`, `movimentosDivida`, `empresas`, `entregasDasn`) com a lista de colunas (primeira coluna `id`; objetos aninhados como JSON numa coluna). Nomes de aba em pt-BR legíveis.
- `contasService: { lerTudo(planilhaId): Promise<DadosContas>; inserir<K extends keyof DadosContas>(planilhaId, aba: K, itens: object[]): Promise<void>; atualizar(planilhaId, aba, id, campos): Promise<void>; apagar(planilhaId, aba, id, quando: Data): Promise<void> }` — `lerTudo` com `values:batchGet` de todas as abas numa chamada; `inserir` com `values:append`; `atualizar` relê a coluna `id` daquela aba, acha a linha e faz `values:update` só nela (erro claro se o id não existir); `apagar` = `atualizar({ apagadoEm })`.
- `migrarParaV2(planilhaId, agora): Promise<void>` — cria as abas que faltam com cabeçalho, grava `config` (saldoInicial 0, dataInicio hoje) e as **categorias padrão** da spec (gasto: Moradia, Contas da casa, Alimentação, Mercado, Mobilidade, Saúde, Lazer, Assinaturas, Compras, Educação, Pets, Impostos, Dívidas, Emprestado, Outros; entrada: Salário, Freela, Bônus, Prêmio, Reembolso, Rendimento, Outros), e atualiza `appProperties.schemaVersion` para `'2'`. Idempotente.
- **Preferências por pessoa** (temas): acrescentar em `types.ts` `Preferencia = Registro & { email: string; tema: 'coral' | 'petroleo' | 'floresta' | 'ameixa' | 'grafite' | 'indigo' | 'agua' }` e `preferencias: Preferencia[]` em `DadosContas`, com a aba correspondente (sem linha = `'coral'`). Função pura `temaDe(dados, email): Tema` em `src/shared/domain/contas/preferencias.ts`, com teste `sem preferência o tema é coral`.
- O `SpreadsheetProvider` chama `migrarParaV2` ao ativar uma planilha com `schemaVersion` `'1'` (ponto de chamada mínimo, com teste).

- [ ] **Step 1: Testes** — `linha ⇄ objeto preserva centavos, datas e alocacao em JSON`; `lerTudo monta DadosContas com uma chamada batchGet`; `inserir usa append na aba certa`; `atualizar acha a linha pelo id relendo a coluna e grava só ela`; `atualizar id inexistente lança erro`; `dois inserir seguidos não se sobrescrevem (append)`; `migração cria só as abas que faltam, grava categorias padrão uma vez e sobe schemaVersion para 2`; `planilha v1 ativada é migrada antes de usar`.
- [ ] **Step 2–4:** RED, implementar, GREEN.
- [ ] **Step 5: Commit** — `feat: planilha v2 com regras e acontecimentos`.

### Task 10: ContasProvider e ações

**Files:** Create `src/shared/contexts/contas/context.ts`, `src/shared/contexts/contas/contas-provider.tsx`, `src/shared/hooks/use-contas.ts`, `src/shared/domain/contas/ids.ts` (`novoId(): string` com `crypto.randomUUID`). Modify `src/shared/router/protected-routes.tsx` (envolver as rotas com planilha ativa no `ContasProvider`). Test: `src/test/shared/contexts/contas/contas-provider.test.tsx`.

**Interfaces:** Consumes Tasks 1–9, `useSpreadsheet`, `useSession`. Produces `useContas(): { status: 'loading' | 'ready' | 'error'; dados: DadosContas | null; error: string | null; recarregar(); acoes: { salvarCartao; salvarConta(conta, escopo?, indice?); apagarConta(id, escopo?, indice?); pagarParcela(parcela, valor, data); pagarFatura(cartaoId, mes, valor, data); ajustarFatura(cartaoId, mes, valorBanco, tipo); pagarComCartao(parcela, opcoes); desmarcarPagamento(id); salvarEntrada; salvarRecebimento; receber(recebimentoId, mes, valor, data); salvarMovimentoDivida; devolucao(pessoaId, valor, data, escolha?); salvarPessoa; salvarCategoria; salvarEmpresa; marcarDasn(empresaId, ano, data); salvarConfig; salvarTema(tema) } ; desfazer(): Promise<void> /* desfaz a última exclusão por ~10 s */ }` — cada ação: valida com o domínio, grava via `contasService`, atualiza `dados` em memória (otimista) e, se a gravação falhar, volta ao estado anterior e lança o erro para a tela mostrar.

- [ ] **Step 1: Testes** — `carrega os dados ao montar`; `pagarFatura abaixo do total rejeita sem gravar`; `pagarComCartao grava conta e pagamento e atualiza dados`; `falha ao gravar desfaz a mudança otimista e repassa o erro`; `apagar e desfazer em até 10 s restaura`; `quem fica registrado como criadoPor/quem é o e-mail da sessão`.
- [ ] **Step 2–4:** RED, implementar, GREEN.
- [ ] **Step 5: Commit** — `feat: provider das contas com acoes otimistas`.
