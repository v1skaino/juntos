# Telas das contas — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Colocar no app as telas aprovadas (Resumo, Contas, Cartões e fatura, Cadastro pelo "+", Empresa, Dívidas), a barra de navegação curva, os 7 temas por pessoa e as transições animadas, todas usando o motor das contas que já existe.

**Architecture:** Cada tela é uma rota em `src/app/protected/<tela>/` (`page.tsx` + `hook.tsx`), lendo `useContas()` e chamando só funções do domínio (`src/shared/domain/contas/*`) para números — a tela nunca recalcula dinheiro. Peças repetidas (valor em reais, seletor de mês, seletor segmentado, folha que sobe, pergunta de escopo, aviso com Desfazer, mensagem de erro de ação) ficam em `src/shared/components/contas/` e são feitas uma vez. Os temas trocam variáveis CSS pelo atributo `data-tema` na raiz; nenhum componente usa hex fixo.

**Tech Stack:** React 19, react-router 7, Tailwind v4 (`@theme` em `src/index.css`), shadcn/ui, lucide-react, react-hook-form + zod v4, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-11-contas-design.md` (regras) e `docs/superpowers/specs/2026-12-11-identidade-visual-design.md` (telas aprovadas, temas, transições). Referência visual e de textos: `docs/prototipos/resumo.html`, `contas.html`, `cartoes.html`, `cadastro.html`, `empresa.html`, `dividas.html`, `ajustes.html`. Pendências do motor: `docs/superpowers/plans/2026-12-12-pendencias-do-motor.md`.

## Global Constraints

- Textos pt-BR **exatamente como nos protótipos**; medidas, cores e tempos também vêm deles.
- Fonte Figtree; **nenhum peso acima de 600**; texto de botão em 500. Botões preenchidos, nunca com borda preta; principal na cor forte do tema, secundário branco.
- Sem cards: seções direto no fundo, separadas por divisória fina, e nada sobre as curvas das ondas.
- Cores só por variável de tema (`--color-onda-1..4`, `--color-forte`, `--color-fundo`); **situação fixa** em todos os temas: vencida `#A63446`, paga `#3B8C6E`; "paga" sempre com ✓ e o texto "paga".
- Dinheiro em centavos inteiros do começo ao fim; exibir só com `formatarReais`. Datas `YYYY-MM-DD`, meses `YYYY-MM`; "hoje" vem de `hojeLocal()`.
- Números (saldo, fatura, limite, juros, dívidas, notas) vêm **só** do domínio: `resumoDoMes`, `faturaDoMes`, `limiteDoCartao`, `estadoDaParcela`, `contasPorPessoa`, `notasDoAno`, `dasDoAno`, `impostosDoAno`, `dasnPendentes`, `ocorrenciasDoMes`, `recebimentosDoMes`.
- Toda gravação passa por `useContas().acoes`; o erro que a ação lançar aparece **abaixo do botão** que a disparou, em vinho, e o botão volta a funcionar.
- Toda exclusão confirma e depois mostra o aviso "Desfazer" por 10 s (`useContas().desfazer`).
- Editar/apagar conta parcelada, assinatura ou recebimento fixo pergunta **depois do Salvar**: "Só este mês" / "Este e os próximos" / "Todos os meses" (escopos `este` / `proximos` / `todos`); conta à vista não pergunta.
- Toda troca de tela é animada (pose da cena quando muda; conteúdo novo entra em sequência, fade + subida curta, 0,2–0,4 s entre blocos; o de saída some em ~0,2 s) e respeita `prefers-reduced-motion`.
- Mobile-first: 360 px sem rolagem horizontal, alvos de toque `min-h-11`; em tela larga o conteúdo fica centralizado com largura máxima.
- Regras do projeto: exports nomeados, `page.tsx`/`hook.tsx`, testes em `src/test/` espelhando `src/`, Vitest sem globals, Conventional Commits com `Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>`, nenhuma referência a outro projeto.

## Review Focus

1. **Valor digitado de jeitos diferentes** ("1.234,56", "1234,5", colar "R$ 50", apagar tudo) → vira o centavo exato ou fica vazio e bloqueia o salvar, nunca `NaN`. Teste na Task 3 (`CampoValor`).
2. **Ação recusada pelo domínio** (fatura abaixo do total, compra em fatura paga, devolução maior que a dívida) → a mensagem exata aparece sob o botão, nada some da tela e dá para corrigir e tentar de novo. Teste na Task 3 (`useAcao`) e em cada formulário que usa.
3. **Planilha nova, sem nada cadastrado** → toda tela abre com um convite para lançar (nunca tela vazia nem erro). Teste em cada tela (Tasks 4, 5, 6, 8, 9, 10).
4. **Troca de mês na virada do ano** (dez → jan → dez) e mês sem nenhum lançamento → seletor anda certo e a tela mostra zeros, não some. Teste na Task 3 (`SeletorMes`) e na Task 4.
5. **Dados ainda carregando ou falha ao ler a planilha** → telas mostram o carregamento da marca ou "Não deu para carregar as contas." com "Tentar de novo" (`recarregar`), sem quebrar. Teste na Task 2.

---

### Task 1: Temas por variável CSS e Aparência nos Ajustes

**Files:**
- Modify: `src/index.css` (tokens renomeados + blocos `[data-tema=…]`), `src/shared/config/brand/colors.ts`, `src/shared/components/cena-ondas/cena-ondas.tsx` e `poses.ts` (camadas leem variáveis), todos os componentes que usam `coral-*`/`marinho` (trocar pelos tokens novos), `src/app/protected/ajustes/page.tsx` e `hook.tsx` (linha "Aparência")
- Create: `src/shared/config/brand/temas.ts`, `src/shared/contexts/tema/tema-provider.tsx`, `src/shared/hooks/use-tema.ts`, `src/app/protected/ajustes/aparencia/page.tsx`, `hook.tsx`
- Test: `src/test/shared/config/brand/temas.test.ts`, `src/test/shared/contexts/tema/tema-provider.test.tsx`, `src/test/app/protected/ajustes/aparencia/page.test.tsx`

**Interfaces:**
- Produces: tokens Tailwind `onda-1`, `onda-2`, `onda-3`, `onda-4`, `forte`, `fundo` (substituem `coral-1..4` e `marinho`; `vencida`, `paga`, `texto-secundario`, `divisoria` ficam).
- `TEMAS: Record<Tema, { nome: string; onda: [string, string, string, string]; forte: string; fundo: string }>` com os hex da tabela da spec; nomes "Coral", "Petróleo", "Verde floresta", "Ameixa", "Grafite", "Índigo", "Verde-água". Fundos *(decisão do Claudio, off-white de cada prévia)*: coral `#FBF7F5`, petroleo `#F5F9FA`, floresta `#F6F9F4`, ameixa `#FAF6FB`, grafite `#F7F7F8`, indigo `#F6F6FC`, agua `#F4FAF9`.
- `TemaProvider` (montado dentro de `ContasRoutes`): aplica `document.documentElement.dataset.tema = temaDe(dados, email)`; antes de os dados carregarem e fora das rotas de contas, vale `coral`.
- `useTema(): { tema: Tema; escolher(tema: Tema): Promise<void> }` — `escolher` aplica na hora e chama `acoes.salvarTema`; se falhar, volta ao anterior e repassa o erro.
- Rota `/ajustes/aparencia`.

- [ ] **Step 1: Testes** — `cada tema tem 4 ondas, forte e fundo da tabela da spec` (valores exatos); `o tema da pessoa logada vai para data-tema`; `sem preferência vale coral`; `o tema da Yasmin não muda o do Lucas` (dados com preferência só da Yasmin, sessão do Lucas → `coral`); `escolher aplica na hora e salva`; `falha ao salvar volta ao tema anterior e mostra o erro`; `Aparência lista os 7 temas com prévia das ondas e marca o atual`; `as camadas da cena usam var(--color-onda-N)` (nenhum hex no `fill`).
- [ ] **Step 2:** `npx vitest run --dir src` → FAIL.
- [ ] **Step 3: Implementar.** Em `index.css`, os tokens padrão ficam no `@theme` (Coral) e cada outro tema é um bloco `:root[data-tema="petroleo"] { --color-onda-1: …; … }`. As camadas da cena usam `style={{ fill: 'var(--color-onda-2)' }}` com `transition: fill .6s` (sem transição com reduzir movimento). Trocar toda ocorrência de `coral-1..4`/`marinho` no código existente pelo token novo (busca no `src/`). "Aparência" entra nos Ajustes como linha que leva a `/ajustes/aparencia`, conforme `docs/prototipos/ajustes.html`.
- [ ] **Step 4:** `npx vitest run --dir src` → PASS; `npx eslint src --quiet`; `npx tsc -b --noEmit`.
- [ ] **Step 5: Conferir no navegador** (`npm run dev`, 360 px): trocar Coral → Petróleo anima as ondas; login e primeiro acesso continuam Coral.
- [ ] **Step 6: Commit** — `feat: sete temas por pessoa com aparencia nos ajustes`.

### Task 2: Navegação curva, rotas das telas e transição

**Files:**
- Modify: `src/shared/components/app-layout/app-layout.tsx`, `src/shared/router/protected-routes.tsx`, `src/shared/components/cena-ondas/poses.ts` (se precisar de pose nova)
- Create: `src/shared/components/app-layout/barra-navegacao.tsx`, `src/shared/components/app-layout/menu-lancar.tsx`, `src/shared/components/app-layout/transicao-de-tela.tsx`, `src/shared/components/app-layout/estado-das-contas.tsx`
- Delete: `src/app/protected/teste/` e seus testes
- Test: `src/test/shared/components/app-layout/*.test.tsx`, `src/test/shared/router/protected-routes.test.tsx`

**Interfaces:**
- Rotas (todas dentro de `ContasRoutes`): `/resumo`, `/contas`, `/contas/:contaId` (detalhe), `/cartoes`, `/cartoes/:cartaoId/:mes` (fatura), `/ajustes`, `/ajustes/aparencia`, `/ajustes/empresa`, `/ajustes/categorias`, `/ajustes/pessoas`, `/ajustes/inicio`, `/lancar/conta`, `/lancar/cartao`, `/lancar/entrada`, `/lancar/recebimento`, `/lancar/divida`, `/dividas/:chave`. Fallback com planilha ativa: `/resumo`. Cada task registra a sua rota; esta task cria as quatro abas e deixa as demais rotas para quem faz a tela.
- `BarraNavegacao` — recorte curvo no centro com o "+" redondo (cor `onda-1`); Resumo e Contas à esquerda, Cartões e Ajustes à direita (ícones lucide, rótulo 12 px, ativo na cor forte). Oculta nas rotas `/lancar/*`.
- `MenuLancar` — o "+" escurece a tela e sobe uma folha de topo curvo "O que você quer lançar?" com Conta ou compra → `/lancar/conta`, Entrada → `/lancar/entrada`, Recebimento fixo → `/lancar/recebimento`, Dívida sem data → `/lancar/divida`, Cartão → `/lancar/cartao`; o "+" gira 45° e vira fechar; Esc e toque fora fecham.
- `TransicaoDeTela` — envolve o `Outlet`: na troca de rota o conteúdo de saída some (0,2 s) e o novo entra; filhos com a classe `entra` sobem em sequência usando `style={{ '--ordem': n }}` (atraso `calc(var(--ordem) * 80ms)`). Sem animação com reduzir movimento.
- Monta `AvisoDesfazerProvider` (Task 3) em volta do conteúdo.
- `EstadoDasContas` — com `status: 'loading'` mostra o `GlobalLoader`; com `'error'` mostra "Não deu para carregar as contas." e "Tentar de novo" (`recarregar`); com `'ready'` renderiza os filhos.

- [ ] **Step 1: Testes** — `com planilha ativa / vai para /resumo`; `a barra tem Resumo, Contas, Cartões e Ajustes e o + no meio`; `tocar no + abre O que você quer lançar? com as 5 opções e o + vira fechar`; `cada opção leva à rota /lancar/*`; `a barra some em /lancar/*`; `trocar de rota anima o conteúdo e com reduzir movimento troca direto`; `contas carregando mostra o carregamento`; `falha ao ler mostra a mensagem e Tentar de novo chama recarregar`; `/teste não existe mais`.
- [ ] **Step 2–4:** RED, implementar conforme `docs/prototipos/resumo.html` (barra) e `cadastro.html` (menu do "+"), GREEN; lint e tsc.
- [ ] **Step 5: Commit** — `feat: barra de navegacao curva, menu do mais e transicao entre telas`.

### Task 3: Peças compartilhadas das telas

**Files:**
- Create em `src/shared/components/contas/`: `campo-valor.tsx`, `valor-grande.tsx`, `seletor-mes.tsx`, `seletor-segmentado.tsx`, `pilulas.tsx`, `folha.tsx`, `pergunta-escopo.tsx`, `confirmar-exclusao.tsx`, `aviso-desfazer.tsx`, `erro-da-acao.tsx`, `linha-de-conta.tsx`, `barra-de-limite.tsx`, `convite-vazio.tsx`; `src/shared/hooks/use-acao.ts`; `src/shared/utils/valor-digitado.ts`
- Create (helper de teste): `src/test/helpers/render-com-contas.tsx`
- Test: um arquivo por peça em `src/test/shared/components/contas/`, `src/test/shared/utils/valor-digitado.test.ts`, `src/test/shared/hooks/use-acao.test.tsx`

**Interfaces:**
- `lerValorDigitado(texto: string): Centavos | null` e `escreverValor(c: Centavos): string` (`"1.234,56"`).
- `CampoValor({ valor: Centavos | null; onChange(v: Centavos | null): void; rotulo: string; grande?: boolean })` — teclado numérico (`inputMode="decimal"`); `grande` é o valor nas ondas dos formulários.
- `SeletorMes({ mes: Mes; onChange(m: Mes): void })` — "Dezembro ▾" / setas; mostra o ano quando não é o de hoje.
- `SeletorSegmentado<T extends string>({ opcoes: { valor: T; rotulo: string }[]; valor: T; onChange(v: T): void })` — faixa branca, ativo preenchido na cor forte.
- `Pilulas` (escolha única com "+ Nova …" opcional e busca ao digitar), `Folha` (topo curvo, fundo escurecido, foco preso, Esc fecha).
- `PerguntaEscopo({ mudancas: string[]; onEscolher(e: EscopoEdicao): void; onCancelar(): void })` — "Só este mês" / "Este e os próximos" / "Todos os meses", com o resumo do que mudou.
- `useAcao<A extends unknown[]>(fn: (...a: A) => Promise<unknown>): { executar(...a: A): Promise<boolean>; ocupado: boolean; erro: string | null; limpar(): void }` — guarda a mensagem do `Error` lançado.
- `ErroDaAcao({ erro })` — texto vinho com `role="alert"` abaixo do botão.
- `AvisoDesfazer` + `AvisoDesfazerProvider` — o provider é montado no `AppLayout` pela Task 2; `avisarExclusao(texto: string)` (via contexto pequeno no mesmo arquivo) mostra "{texto} · Desfazer" por 10 s; Desfazer chama `useContas().desfazer`.
- `renderComContas(ui, { dados?: Partial<DadosContas>; acoes?: Partial<AcoesContas>; email?: string; rota?: string })` — monta `ContasContext` falso + router + sessão, para todos os testes de tela.

- [ ] **Step 1: Testes** — `lerValorDigitado`: `"1.234,56"→123456`, `"1234,5"→123450`, `"R$ 50"→5000`, `"0,07"→7`, `""→null`, `"abc"→null`; `CampoValor mostra o valor formatado e devolve centavos`; `SeletorMes anda de 2026-12 para 2027-01 e volta`; `SeletorSegmentado marca o ativo com aria-pressed`; `Folha fecha com Esc e devolve o foco`; `PerguntaEscopo devolve este, proximos e todos`; `useAcao guarda a mensagem do erro e libera o botão`; `AvisoDesfazer some depois de 10 s e Desfazer chama desfazer` (timers falsos); `ConviteVazio mostra o texto e o botão de lançar`.
- [ ] **Step 2–4:** RED, implementar seguindo o visual dos protótipos, GREEN; lint e tsc.
- [ ] **Step 5: Commit** — `feat: pecas compartilhadas das telas das contas`.

### Task 4: Resumo

**Files:** Create `src/app/protected/resumo/page.tsx`, `hook.tsx`, `secoes/*.tsx` (atencao, saldo-acumulado, cartoes, quem-gastou, juros, por-categoria, dividas). Modify `protected-routes.tsx`. Test `src/test/app/protected/resumo/*.test.tsx`.

**Interfaces:**
- Consumes: `resumoDoMes(dados, mes, visao, hoje)`, `faturaDoMes`, `limiteDoCartao`, `contasPorPessoa`; peças da Task 3.
- `useResumoPage(): { mes; setMes; visao: Visao; setVisao; resumo; cartoes: { cartao; fatura; limite }[]; dividas: { voces devem / devem pra voces }; pessoas: string[] }` — `visao` começa em `casal`; opções "Casal", primeiro nome de cada pessoa do casal, "junto$".

- [ ] **Step 1: Testes** — `declara a pose topo`; `mostra Saldo do mês, Entrou e Saiu do resumoDoMes`; `seletor Casal | Lucas | Yasmin | junto$ troca a visão`; `saldo acumulado só na visão Casal`; `atenção lista vencidas, fatura a vencer e DASN com o valor`; `cartão mostra situação, valor da fatura e limite livre e leva a /cartoes/:id/:mes`; `quem gastou mostra barra e legenda`; `juros do mês e do ano`; `por categoria em ordem do maior`; `dívidas: Vocês devem e Devem pra vocês este mês e no total`; `planilha vazia mostra zeros e o convite para lançar a primeira conta`; `trocar para janeiro do ano seguinte recalcula`.
- [ ] **Step 2–4:** RED, implementar conforme `docs/prototipos/resumo.html` (cabeçalho B, valores A, seletor A), GREEN.
- [ ] **Step 5: Commit** — `feat: tela de resumo`.

### Task 5: Lançar conta ou compra e cartão (cadastro e edição)

**Files:** Create `src/app/protected/lancar/conta/page.tsx`, `hook.tsx`, `src/app/protected/lancar/cartao/page.tsx`, `hook.tsx`, `src/shared/components/contas/escolher-pessoa.tsx`. Modify `protected-routes.tsx`, `src/shared/domain/contas/validacoes.ts` (pendência). Test `src/test/app/protected/lancar/*`.

**Interfaces:**
- Consumes: `acoes.salvarConta(conta, escopo?, indice?)`, `acoes.salvarCartao`, `acoes.salvarPessoa`, `faturaDaCompra`/`datasDaFatura`, `dividirEmParcelas`.
- `/lancar/conta` também edita: `/lancar/conta?editar={contaId}&indice={n}`; `/lancar/cartao?editar={cartaoId}` edita o cartão (a fatura e a lista de cartões levam para lá).
- `EscolherPessoa({ valor; onChange; permitirNova })` — pílulas com as pessoas cadastradas e o outro do casal, "+ Nova pessoa" com sugestão das parecidas (mesmo nome sem acento/caixa) para evitar duplicada.

- [ ] **Step 1: Testes** — `valor grande nas ondas e À vista / Parcelada / Assinatura`; `parcelada mostra 10x de R$ 300,00 e Já paguei N de M`; `sem cartão o campo vira Vencimento com padrão dia 10 do mês seguinte`; `com cartão explica ao vivo a fatura e as parcelas` (ex.: compra em 03/12 no cartão que fecha dia 3 → "entra na fatura de janeiro"); `Emprestado para com pessoas e + Nova pessoa sugere a parecida`; `salvar nova chama salvarConta sem escopo e volta`; `editar parcelada pergunta o escopo depois do Salvar`; `editar à vista não pergunta`; `erro da ação aparece abaixo do Salvar`; `novo cartão: prévia acompanha apelido e cor; fecha e vence 1–31; últimos 4 números opcionais com aviso`; `linha de assinatura sem parcelas na planilha pode ser editada` (pendência: `validarConta` aceita `parcelas` ausente em assinatura).
- [ ] **Step 2–4:** RED, implementar conforme `docs/prototipos/cadastro.html`, GREEN.
- [ ] **Step 5: Commit** — `feat: lancar e editar conta e cartao`.

### Task 6: Contas — A pagar, detalhe, pagar e pagar com cartão

**Files:** Create `src/app/protected/contas/page.tsx`, `hook.tsx`, `abas/a-pagar.tsx`, `abas/entradas.tsx` (só `export function AbaEntradas() { return null }`), `abas/dividas.tsx` (idem `AbaDividas`), `src/app/protected/contas/detalhe/page.tsx`, `hook.tsx`, `pagar-com-cartao.tsx`. Modify `protected-routes.tsx`, `src/shared/contexts/contas/contas-provider.tsx` (pendência). Test `src/test/app/protected/contas/*`.

**Interfaces:**
- Consumes: `ocorrenciasDoMes`, `estadoDaParcela`, `acoes.pagarParcela`, `acoes.pagarComCartao`, `acoes.desmarcarPagamento`, `acoes.apagarConta`, `resumoDoMes(...).criticas`.
- Página `/contas` com topo "Contas", `SeletorMes`, "Falta pagar" grande e "já foi pago"; `SeletorSegmentado` **A pagar | Entradas | Dívidas** renderizando `AbaAPagar`, `AbaEntradas`, `AbaDividas` (as duas últimas são preenchidas nas Tasks 7 e 9). Aba inicial pela query `?aba=`.

- [ ] **Step 1: Testes** — `A pagar lista dia, nome, situação, dono e valor`; `situação mostra vencida, vence em N dias e N% acima da média`; `quadradinho marca paga pelo valor previsto na data de hoje`; `pagas ficam esmaecidas no fim com paga por {pessoa}`; `detalhe: pagar R$ 250 numa de R$ 241 avisa R$ 9,00 a mais: entra como juros`; `pagar com cartão mostra cartão, vezes, total, aviso de juros e o que vai acontecer`; `pagar com cartão numa fatura já paga mostra a mensagem do domínio`; `desmarcar pagamento confirma e mostra Desfazer`; `apagar parcelada pergunta o escopo e mostra Desfazer`; `apagar a compra (pago com cartão) é recusado com Desmarque o pagamento da conta de origem primeiro.` (pendência: trava no provider + domínio); `mês sem contas mostra o convite para lançar`.
- [ ] **Step 2–4:** RED, implementar conforme `docs/prototipos/contas.html`, GREEN.
- [ ] **Step 5: Commit** — `feat: contas a pagar com detalhe e pagar com cartao`.

### Task 7: Entradas e recebimentos fixos

**Files:** Modify `src/app/protected/contas/abas/entradas.tsx`. Create `src/app/protected/lancar/entrada/page.tsx`, `hook.tsx`, `src/app/protected/lancar/recebimento/page.tsx`, `hook.tsx`. Modify `protected-routes.tsx`. Test `src/test/app/protected/contas/abas/entradas.test.tsx`, `src/test/app/protected/lancar/{entrada,recebimento}/*`.

**Interfaces:**
- Consumes: `recebimentosDoMes`, `contasPorPessoa` (devoluções do mês), `acoes.salvarEntrada`, `acoes.salvarRecebimento`, `acoes.receber`, `acoes.devolucao`.
- Aba: "A receber" (recebimentos fixos e devoluções do mês com "Recebi"; atrasados em vinho) e "Recebido" (tudo que entrou no mês, com ✓ verde).
- Nova entrada: valor, data, descrição, dono, categoria de entrada, interruptor "Com nota fiscal" → empresa e número da nota (opcional); "Repetir" a partir de uma entrada recebida.
- Recebimento fixo: descrição, valor, dia, dono, categoria, empresa opcional; editar pergunta o escopo; "Pausar" / "Retomar".

- [ ] **Step 1: Testes** — `A receber mostra recebimentos do mês e atrasado em vinho`; `Recebi abre valor e data já preenchidos e chama receber`; `devolução da Mãe aparece em A receber e Recebi chama devolucao`; `Recebido lista entradas do mês com check`; `nova entrada com nota exige empresa`; `recebimento fixo: salvar, pausar e retomar`; `Repetir abre nova entrada com os mesmos dados e a data de hoje`; `sem entradas mostra o convite`.
- [ ] **Step 2–4:** RED, implementar conforme `docs/prototipos/contas.html` (aba Entradas) e `empresa.html` (entrada com nota), GREEN.
- [ ] **Step 5: Commit** — `feat: entradas e recebimentos fixos`.

### Task 8: Cartões e fatura

**Files:** Create `src/app/protected/cartoes/page.tsx`, `hook.tsx`, `src/app/protected/cartoes/fatura/page.tsx`, `hook.tsx`, `ajustar-valor.tsx`, `pagar-fatura.tsx`. Modify `protected-routes.tsx`, `src/shared/domain/contas/faturas.ts` (pendências). Test `src/test/app/protected/cartoes/*`, `src/test/shared/domain/contas/faturas.test.ts`.

**Interfaces:**
- Consumes: `faturaDoMes`, `limiteDoCartao`, `validarPagamentoFatura`, `validarAjuste`, `acoes.pagarFatura`, `acoes.ajustarFatura`, `acoes.salvarCartao` (arquivar).
- Pendências resolvidas aqui: `faturaDoMes(...).porDono` passa a atribuir o emprestado **entre o casal** a quem pegou emprestado (mesma regra do resumo; emprestado para fora continua fora); `limiteDoCartao` conta o item de ajuste de fatura não paga.

- [ ] **Step 1: Testes** — domínio: `porDono põe a compra emprestada ao Lucas no Lucas`; `ajuste Outros de fatura aberta ocupa limite`. Telas: `lista mostra total das faturas do mês e limite livre somado`; `cada cartão com chip de cor, apelido, dono, final, situação, valor e barra de limite`; `arquivados embaixo e + Novo cartão leva a /lancar/cartao`; `fatura troca de mês pelas setas`; `itens com etiqueta do dono e de Emprestado para, estorno em verde, Outros (não lançado)`; `total por pessoa no fim`; `R$ 3.000,00 do limite estão emprestados com a lista por pessoa`; `ajustar valor menor que o lançado mostra a mensagem e não salva`; `pagar fatura avisa R$ X a mais: entra como juros e recusa menor que o total`; `fatura paga não oferece Ajustar valor`; `sem cartões mostra o convite`.
- [ ] **Step 2–4:** RED, implementar conforme `docs/prototipos/cartoes.html`, GREEN.
- [ ] **Step 5: Commit** — `feat: cartoes, fatura, ajuste e pagamento`.

### Task 9: Dívidas

**Files:** Modify `src/app/protected/contas/abas/dividas.tsx`, `src/shared/domain/contas/validacoes.ts` (pendência). Create `src/app/protected/dividas/page.tsx`, `hook.tsx` (dívida por dentro e pessoa que deve), `abater.tsx`, `src/app/protected/lancar/divida/page.tsx`, `hook.tsx`, `src/app/protected/ajustes/pessoas/page.tsx`, `hook.tsx`. Modify `protected-routes.tsx`. Test `src/test/app/protected/{contas/abas/dividas,dividas,lancar/divida,ajustes/pessoas}/*`.

**Interfaces:**
- Consumes: `contasPorPessoa`, `alocarDevolucao`, `acoes.salvarMovimentoDivida`, `acoes.devolucao`, `acoes.salvarPessoa`.
- Rota `/dividas/:chave`, `chave = ${pessoaId}:${sentido}:${credor}` (codificada na URL).
- Pendência: `validarMovimento` exige `parcelas` inteiro ≥ 1 e `primeiroVencimento` quando o empréstimo é parcelado.

- [ ] **Step 1: Testes** — `topo mostra Vocês devem e Devem pra vocês`; `Vocês devem: falta X de Y com barra e último abatimento`; `Devem pra vocês: total, R$ X este mês e para quem deve`; `quitadas no fim`; `por dentro: Abater mostra depois disso, falta X; conta como gasto de {mês}`; `Aumentar dívida soma`; `pessoa que deve: Recebi de volta divide entre com data e sem data e deixa escolher`; `devolução maior que o que falta mostra a mensagem do domínio`; `nova dívida: sem data, ou parcelada (500 em 3x a partir de 10/01)`; `parcelado sem primeiro vencimento é recusado`; `pessoas: renomear e não deixar criar duplicada`; `sem dívidas mostra o convite`.
- [ ] **Step 2–4:** RED, implementar conforme `docs/prototipos/dividas.html`, GREEN.
- [ ] **Step 5: Commit** — `feat: dividas, devolucoes e pessoas`.

### Task 10: Empresa, categorias e início das contas (Ajustes)

**Files:** Create `src/app/protected/ajustes/empresa/page.tsx`, `hook.tsx`, `nova-empresa.tsx`, `src/app/protected/ajustes/categorias/page.tsx`, `hook.tsx`, `src/app/protected/ajustes/inicio/page.tsx`, `hook.tsx`. Modify `src/app/protected/ajustes/page.tsx` (linhas Minha empresa, Categorias, Pessoas, Início das contas), `protected-routes.tsx`, `src/shared/contexts/spreadsheet/spreadsheet-context.tsx` (pendência). Test `src/test/app/protected/ajustes/{empresa,categorias,inicio}/*`, teste do contexto da planilha.

**Interfaces:**
- Consumes: `notasDoAno`, `dasDoAno`, `impostosDoAno`, `dasnPendentes`, `acoes.salvarEmpresa`, `acoes.marcarDasn`, `acoes.pagarParcela` (DAS), `acoes.salvarCategoria`, `acoes.salvarConfig`.
- Início das contas: saldo inicial (`CampoValor`) e data de início.
- Categorias: listas de gasto e de entrada; criar, renomear, esconder; apagar só quando não está em uso (mensagem do domínio).
- Pendência: `select` de planilha passa a ignorar resposta de uma escolha anterior (id do pedido, como o `load`).

- [ ] **Step 1: Testes** — `empresa: seletor de ano, notas no ano grande, % do limite com barra`; `barras por mês com o mês atual destacado e a média`; `grade de 12 meses do DAS: pago, pago com juros, em aberto`; `pagar DAS pelo quadradinho`; `DASN 2026 a entregar a partir de jan e Marcar entregue`; `nova empresa: nome, dono, CNPJ opcional, DAS valor e dia, limite opcional`; `sem empresa mostra Cadastrar empresa`; `categorias: criar, renomear, esconder; apagar em uso mostra a mensagem`; `início: salvar saldo inicial e data`; `trocar A→B rápido termina com B ativa`.
- [ ] **Step 2–4:** RED, implementar conforme `docs/prototipos/empresa.html` e `ajustes.html`, GREEN.
- [ ] **Step 5: Commit** — `feat: empresa, categorias e inicio das contas nos ajustes`.

### Task 11: Acabamento, README e conferência no celular

**Files:** Modify `README.md` (Manual de marca: temas, barra, transições; regras das contas revistas na implementação: compra em fatura paga, ordem da devolução, notas da empresa), `docs/superpowers/plans/2026-12-12-pendencias-do-motor.md` (riscar o que foi resolvido).

- [ ] **Step 1:** `npm run build` e `npx vitest run --dir src` → PASS.
- [ ] **Step 2: Conferência no navegador** (`npm run dev`, 360 px e 1280 px), uma passada por tela com cada um dos 7 temas: sem rolagem horizontal, sem hex fora do tema, transições e reduzir movimento; anexar prints ao relatório.
- [ ] **Step 3: README** atualizado com as regras acima.
- [ ] **Step 4: Commit** — `docs: manual de marca e regras das contas no readme`.

## Ordem de execução (ondas)

T1 → T3 → T2 → T4 ∥ T5 ∥ T6 ∥ T8 ∥ T10 → T7 ∥ T9 → T11 (T3 antes de T2 porque a T2 monta o aviso de Desfazer e usa o `renderComContas`). As tasks da mesma onda só se cruzam em `protected-routes.tsx` (uma linha de rota cada) e no `index.css` — conflito de merge esperado e simples.
