# Comandos das contas

Referência de cada ação de escrita das contas (`src/shared/domain/contas/comandos/`):
o que ela faz, que regras checa, as mensagens de recusa exatas e o que ela grava.

## O que é um comando

Um comando é uma função **pura**: recebe os dados atuais (`DadosContas`), o pedido
(os parâmetros da ação) e o `Agora` (hoje, quem está usando e um gerador de id —
ver `src/shared/domain/contas/editar-regra.ts`) e devolve um `ResultadoComando`
— o plano de escrita (`PlanoDeEscrita`: o que inserir e o que atualizar), e
opcionalmente se é uma exclusão, o valor a devolver pra quem chamou e uma
config nova. Sem React, sem `fetch`, sem `Date.now()` — tudo isso entra pelo
`Agora`. Regra violada não devolve nada: lança um `Error` com uma mensagem em
português pronta pra mostrar na tela.

As telas nunca chamam o comando direto. Elas chamam a ação equivalente em
`useContas().acoes`, por exemplo:

```ts
const { acoes } = useContas()
await acoes.salvarCartao({ ...cartao, diaFechamento: 10 })
```

`AcoesContas` (`src/shared/contexts/contas/context.ts`) é a lista de ações que
as telas enxergam — uma por comando, com os mesmos parâmetros (menos
`dados` e `agora`, que o provider resolve sozinho).

Os exemplos abaixo mostram o `try/catch` manual para deixar clara a mensagem
de cada recusa; numa tela de verdade, prefira `useAcao` (ver
`docs/referencia/componentes.md`), que já cobre o estado de "ocupado" e guarda
a mensagem do erro sem esse `try/catch` repetido.

### Caminho de execução (`contas-provider.tsx`)

Cada ação (e cada recarga) entra numa **fila** (`enfileirar`), uma de cada
vez, sempre sobre os dados mais recentes (inclusive o que a ação anterior da
fila acabou de aplicar). Dentro da vez dela:

1. Roda o comando do domínio com os dados atuais. Regra violada lança o
   `Error` ali mesmo — nada é aplicado nem gravado.
2. Aplica o plano em memória **na hora** (otimista) — a tela já muda antes de
   qualquer chamada de rede.
3. Grava o plano inteiro numa única chamada atômica
   (`contasService.gravarPlanoAtomico`, um só `spreadsheets.batchUpdate` do
   Google Sheets — ou tudo é gravado, ou nada é).
4. Se a gravação falhar (rede caiu no meio, por exemplo), **relê a planilha
   inteira** (`lerTudo`) — ela é a verdade, porque outra pessoa pode ter
   gravado algo nesse meio tempo. Se nem reler der certo, os dados voltam ao
   que eram antes da ação. De todo jeito, o erro é repassado pra tela.
5. Se o comando marcou o resultado como **exclusão**, o plano inverso fica
   guardado por **10 segundos**: `useContas().desfazer()` desfaz só dentro
   desse prazo. Qualquer outra gravação nesse meio tempo esquece essa
   exclusão (o inverso dela poderia atropelar o que veio depois). Comandos
   que não excluem (editar, pagar, criar) não entram nesse mecanismo.

Trocar de planilha ativa durante uma ação em fila faz ela ser recusada com
`'A planilha mudou. Tente de novo.'`.

## Cartão (`cartao.ts`)

**`salvarCartao(cartao: ParaSalvar<Cartao>): Promise<Cartao>`**

Cria ou atualiza um cartão.

- Regras, em ordem: 1) `diaFechamento` e `diaVencimento` precisam estar entre
  1 e 31; 2) se o salvar é uma exclusão (`apagadoEm` novo num cartão ativo),
  recusa se ainda houver compra ativa nele; 3) senão (criação, edição comum ou
  arquivar), recusa se a mudança alterar o total de alguma fatura já paga.
- Mensagens: `'O dia precisa estar entre 1 e 31.'` ·
  `'Esse cartão tem compras. Arquive em vez de apagar.'` ·
  `'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.'`
- Grava: aba `cartoes` — insere o cartão novo, ou atualiza só os campos que
  mudaram (campo que sumiu limpa a célula).
- Retorna: o cartão salvo (como ficou).
- Desfazer: sim, só quando apaga (sem compras). Arquivar **não** é exclusão.
- Escopo: não se aplica.

```tsx
try {
  await acoes.salvarCartao({ ...cartao, diaFechamento: 10 })
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra salvar o cartão.')
}
```

## Conta (`conta.ts`)

**`salvarConta(conta: ParaSalvar<Conta>, escopo?: EscopoEdicao, indice?: number): Promise<void>`**

Cria uma conta nova (entra como está) ou edita a conta existente — inclusive
a conta virtual do DAS (`das:<empresaId>`) — a partir da parcela `indice`, no
`escopo` pedido (ver `editar-regra.ts`).

- Regras, em ordem: 1) `validarConta`: `parcelas` inteiro ≥ 1 (na
  assinatura, `parcelas` ausente — célula vazia na planilha — é aceito, porque
  ela repete sem fim); parcelada com pelo menos 2 parcelas e `jaPagas` (se
  informado; célula vazia vale zero) inteiro de 0 até `parcelas` (todas
  pagas = compra quitada) — essas duas só na criação ou quando tipo,
  parcelas ou já pagas fazem parte da mudança (renomear uma linha antiga
  nunca trava); `valorTotal` em centavos inteiros e diferente de zero;
  `valorTotal` negativo só com `cartaoId`; `dia` (se informado) entre 1 e
  31. 2) se a conta existe e nada mudou, não grava nada. 3) se mudou, monta
  o plano da edição no escopo pedido. 4) em criação ou edição, recusa se a
  mudança alterar o total de alguma fatura já paga.
- Mensagens: `'O número de parcelas precisa ser um número inteiro maior que zero.'`
  · `'Parcelada precisa de pelo menos 2 parcelas.'` ·
  `'As parcelas já pagas precisam ser de 0 até o número de parcelas.'` ·
  `'O valor precisa estar em centavos inteiros.'` ·
  `'O valor precisa ser maior que zero.'` ·
  `'Valor negativo (estorno) só vale para compra no cartão.'` ·
  `'O dia precisa estar entre 1 e 31.'` ·
  `'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.'`
- Grava: aba `contas` (insere a nova, ou — em "próximos" — insere a regra
  nova e encerra a antiga); aba `excecoes` (escopo "este", ou exceções
  herdadas em "próximos"); aba `empresas` (DAS); pagamentos e alocações de
  dívida só trocam o ponteiro da parcela quando a regra muda em "próximos".
- Retorna: nada.
- Desfazer: não (não é exclusão).
- Escopo — o que cada um espera na `conta` enviada (contrato de
  `editar-regra.ts`; a tela manda o campo igual ao atual quando não mexeu
  nele, e só o que difere vira mudança):
  - `este` (exceção só daquela parcela): `valorTotal` = o **valor da
    parcela**; `data` = o novo vencimento (sem cartão) ou uma data de compra
    que caia na fatura escolhida (com cartão — `dataDeCompraDaFatura(mes,
    cartao)`, de `fatura-calendario.ts`). Os dois são comparados com a
    **parcela como está hoje** (com as exceções — `parcelaBaseEAtual`, de
    `editar-regra.ts`), não com a regra: igual não muda nada; igual ao que a
    regra daria limpa aquele campo da exceção (a parcela volta a seguir a
    regra); diferente grava na exceção. Sem nada mudando, nenhuma exceção é
    criada. `valorTotal` igual ao total da regra só conta como valor da
    parcela quando é também o valor da parcela pela regra (assim só renomear
    uma parcelada não vira valor de parcela); `data` igual à da regra só
    conta na 1ª parcela.
  - `proximos` (corta a série dali e cria uma regra nova): `data` = a data da
    parcela editada (mesmas regras de cima); `valorTotal` = o total da série
    inteira (redividido e cortado a partir da parcela) ou `valoresParcelas`
    da série inteira (valores à mão por parcela). As exceções das parcelas
    que passam para a regra nova vão junto, **menos** os campos editados
    agora (valor, ou vencimento/fatura quando a data ou o cartão mudam); o
    resto delas (ex.: `removida`) continua. Sobrando uma parcela só, a regra
    nova é **à vista**.
  - `todos` (o padrão — edita a regra toda): `data` e `valorTotal` da própria
    regra (1ª parcela e total). Mudando valor (total, parcelas ou valores à
    mão) ou data/cartão, as exceções das parcelas desta regra perdem esse
    campo (o editado vale mais); o resto delas fica.
  - Em **qualquer** escopo, os campos de `CAMPOS_DA_SERIE` — descrição,
    categoria, dono, emprestado para — valem para toda a série (a regra
    editada e as ligadas por `origemId`), no mesmo plano ("nome, categoria e
    dono mudam em tudo"); apagar (`apagadoEm`) segue o escopo.

```tsx
try {
  await acoes.salvarConta({ ...conta, valorTotal: novoValor }, 'proximos', indiceDaParcela)
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra salvar a conta.')
}
```

**`apagarConta(id: string, escopo?: EscopoEdicao, indice?: number): Promise<void>`**

Apaga a conta (ou regra) no escopo pedido. Os pagamentos das parcelas que
deixam de existir por causa disso são apagados junto, no mesmo plano (e
voltam juntos no desfazer).

- Regras, em ordem: 1) a conta (ou regra) precisa existir; 2) a conta não
  pode ser a compra gerada por "pagar com cartão" enquanto o pagamento da
  conta de origem (ativo, com `viaCartaoContaId` igual ao `id`) aponta para
  ela — em qualquer escopo; apagar direto deixaria a origem "paga via
  cartão" valendo zero e o gasto sumiria. O caminho é desmarcar o pagamento
  da origem (`desmarcarPagamento`), que apaga a compra junto; 3) a exclusão
  não pode alterar o total de alguma fatura já paga.
- Mensagens: `` `Conta ${id} não encontrada` `` ·
  `'Desmarque o pagamento da conta de origem primeiro.'` ·
  `'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.'`
- Grava: aba `contas` (`apagadoEm`, ou a exceção/encerramento do escopo
  escolhido); aba `excecoes` quando o escopo é "este"; aba `pagamentos`
  (apaga os pagamentos das parcelas que sumiram). Apagar a conta de origem
  paga com cartão apaga o pagamento dela, mas a compra "(pago com cartão)"
  continua no cartão.
- Retorna: nada.
- Desfazer: sim, sempre (toda chamada é exclusão).
- Escopo: `este` · `proximos` · `todos` (o padrão).

```tsx
try {
  await acoes.apagarConta(conta.id, 'todos')
  // até 10s depois: await desfazer() reverte.
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra apagar a conta.')
}
```

## Pagamento (`pagamento.ts`)

**`pagarParcela(parcela: Parcela, valor: Centavos, data: Data): Promise<void>`**

Paga uma parcela fora do cartão (a de cartão é paga junto com a fatura).

- Regras, em ordem: 1) a parcela não pode ter `cartaoId`; 2) a parcela não
  pode já estar paga.
- Mensagens: `'Parcela no cartão é paga junto com a fatura.'` ·
  `'Essa conta já está paga.'` (`MENSAGEM_JA_PAGA`, de `comum.ts`)
- Grava: aba `pagamentos` — insere o pagamento, alvo
  `{ tipo: 'parcela', contaId, indice }`.
- Retorna: nada.
- Desfazer: não.
- Escopo: não se aplica.

```tsx
try {
  await acoes.pagarParcela(parcela, valorPago, hoje)
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra marcar como paga.')
}
```

**`pagarComCartao(parcela: Parcela, opcoes: OpcoesPagarComCartao): Promise<void>`**

Paga uma parcela fora do cartão transformando-a numa compra nova num cartão
(a parcela original passa a valer zero, com os juros só marcados).

- Regras, em ordem: 1) a conta da parcela precisa existir; 2) se a parcela
  ainda não é do cartão, ela não pode já estar paga; 3) a parcela não pode já
  ter `cartaoId` (senão já está no cartão); 4) `opcoes.vezes` precisa ser
  inteiro ≥ 1; 5) `opcoes.totalNoCartao` precisa ser maior que zero; 6) a
  compra nova não pode cair numa fatura já paga.
- Mensagens: `` `Conta ${parcela.contaId} não encontrada` `` ·
  `'Essa conta já está paga.'` · `'Essa conta já está no cartão.'` ·
  `'O número de vezes precisa ser um número inteiro maior que zero.'` ·
  `'O total no cartão precisa ser maior que zero.'` ·
  `'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.'`
- Grava: aba `contas` (insere a compra nova, mesma categoria/dono da conta
  original); aba `pagamentos` (insere o pagamento da parcela original, valor
  `0`, com `viaCartaoContaId` e `jurosMarcados`).
- Retorna: nada.
- Desfazer: não.
- Escopo: não se aplica.

```tsx
try {
  await acoes.pagarComCartao(parcela, { cartaoId, vezes: 2, totalNoCartao, data: hoje })
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra pagar com o cartão.')
}
```

**`desmarcarPagamento(id: string): Promise<void>`**

Desmarca um pagamento (e a compra gerada, se foi "pago com cartão").

- Regras, em ordem: 1) o pagamento precisa existir e estar ativo; 2) se ele
  foi feito com cartão, a compra gerada não pode já estar numa fatura paga.
- Mensagens: `` `Pagamento ${id} não encontrado` `` ·
  `'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.'`
- Grava: aba `pagamentos` (`apagadoEm`); aba `contas` também, se o pagamento
  tinha gerado uma compra no cartão.
- Retorna: nada.
- Desfazer: sim, sempre (toda chamada é exclusão).
- Escopo: não se aplica.

```tsx
try {
  await acoes.desmarcarPagamento(pagamento.id)
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra desmarcar.')
}
```

## Fatura (`fatura.ts`)

**`pagarFatura(cartaoId: string, mes: Mes, valor: Centavos, data: Data): Promise<void>`**

Paga a fatura inteira de um cartão num mês (nunca menos que o total).

- Regras, em ordem: 1) a fatura não pode já estar paga; 2) o valor não pode
  ser menor que o total da fatura.
- Mensagens: `'Essa fatura já está paga.'` ·
  `` `O valor pago não pode ser menor que o total da fatura (${total em reais}).` ``
- Grava: aba `pagamentos` — insere o pagamento, alvo
  `{ tipo: 'fatura', cartaoId, mes }`.
- Retorna: nada.
- Desfazer: não.
- Escopo: não se aplica.

```tsx
try {
  await acoes.pagarFatura(cartao.id, mes, totalDaFatura, hoje)
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra pagar a fatura.')
}
```

**`ajustarFatura(cartaoId: string, mes: Mes, valorBanco: Centavos, tipo: 'outros' | 'juros'): Promise<void>`**

Ajusta a fatura ao valor que veio do banco (ex.: taxas que o app não lançou).

- Regras, em ordem: 1) a fatura não pode já estar paga (o ajuste mudaria o
  total e o que já foi pago ficaria menor que ele); 2) o valor do banco não
  pode ser menor que a soma já lançada.
- Mensagens: `'Essa fatura já está paga. Desmarque o pagamento da fatura primeiro.'`
  · `` `O valor não pode ser menor que o que já foi lançado (${soma em reais}).` ``
- Grava: aba `ajustesFatura` — insere o ajuste (`cartaoId`, `mes`,
  `valorBanco`, `tipo`).
- Retorna: nada.
- Desfazer: não.
- Escopo: não se aplica.

```tsx
try {
  await acoes.ajustarFatura(cartao.id, mes, valorDoBanco, 'juros')
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra ajustar a fatura.')
}
```

### Leituras da fatura (`faturas.ts`)

Não gravam nada; são o que as telas de cartão e fatura mostram.

- **`faturaDoMes(...).porDono`** — parte de cada dono na fatura, com a mesma
  regra do resumo: compra emprestada **entre o casal** conta para quem pegou
  emprestado (ex.: emprestada ao Lucas no cartão da Yasmin → Lucas); compra
  emprestada para uma pessoa de fora fica de fora.
- **`faturaDoMes(...).porEmprestimo`** — só as compras emprestadas para
  pessoas de fora, por pessoa. `porDono` + `porEmprestimo` somam o total da
  fatura (inclusive o item do ajuste, que é do dono do cartão).
  Compra só na categoria Emprestado, sem "Emprestado para" marcado, fica no
  `porDono` do dono da compra (o resumo a trata como emprestada para fora).
- **`faturaDoMes(...).status`** — fatura sem nada a pagar (total ≤ 0: vazia
  ou só com estorno) nunca fica `vencida`: passado o vencimento, continua
  `fechada`.
- **`faturaAtual(dados, cartaoId, hoje)`** — a fatura que importa agora num
  cartão (a que a lista de cartões mostra): a `vencida` mais antiga (sem
  pagar, com total > 0 e que não venceu antes de `config.dataInicio`); sem
  nenhuma, a primeira com vencimento em hoje ou depois (aberta ou fechada).
- **`limiteDoCartao(...).usado`** — parcelas não pagas **mais** a diferença do
  ajuste ("Outros (não lançado)"/"Juros e encargos") de cada fatura ainda não
  paga, menos as que venceram antes de `config.dataInicio`. `emprestadoPorPessoa` continua só com as compras emprestadas (de fora
  ou entre o casal).
- **`diferencaDoAjuste(somaLancada, valorBanco)`** — a diferença que o ajuste
  criaria (nunca negativa); a tela "Ajustar valor" mostra "A diferença de R$ X
  é:".
- **`jurosDoPagamento(total, valor)`** — o que o valor pago passa do total
  (nunca negativo); a tela "Pagar fatura" mostra "R$ X a mais: entra como
  juros.".

## Entrada e recebimento (`entrada.ts`)

**`salvarEntrada(entrada: ParaSalvar<Entrada>): Promise<Entrada>`**

Cria ou atualiza uma entrada (sem regra própria além do "salvar" comum).

- Grava: aba `entradas`.
- Retorna: a entrada salva.
- Desfazer: sim, só quando a mudança é apagar uma entrada ativa.
- Escopo: não se aplica.

```tsx
try {
  await acoes.salvarEntrada({ ...entrada, apagadoEm: hoje })
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra apagar a entrada.')
}
```

**`salvarRecebimento(recebimento: ParaSalvar<Recebimento>, escopo?: EscopoEdicao, mes?: Mes): Promise<Recebimento>`**

Cria ou atualiza um recebimento fixo. Na edição, `escopo` (a partir de `mes`,
o mês aberto na tela) diz até onde a mudança vale — a tela pergunta depois
do "Salvar" ("Só este mês" / "Este e os próximos" / "Todos os meses"), como
nas contas. Um recebimento pode virar uma **cadeia** de regras ligadas por
`origemId` (cada "Este e os próximos" cria uma regra nova a partir do mês);
`proximos`, `todos`, apagar, pausar e retomar valem para a cadeia inteira dali
em diante. Entradas já marcadas ("Recebi") nunca mudam de valor nem de data;
só trocam o ponteiro `recebimentoId` quando o mês delas passa para uma regra
nova.

- Regras, em ordem: 1) recebimento novo (sem `id`, ou `id` que não existe) ou
  sem `escopo`: o "salvar" comum (`montarSalvar`); 2) sem nenhuma mudança:
  não grava nada; 3) `todos` (ou sem `mes`): a cadeia inteira; 4) senão, a
  regra da cadeia que vale em `mes` e o plano do escopo:
  - **`este`** — só o **valor** daquele mês: um ajuste `{ mes, valor }` em
    `valoresPorMes` da mesma regra (de novo no mesmo mês, troca o ajuste;
    `recebimentosDoMes` usa o último de cada mês). O valor novo é comparado
    com o que o mês já vale (`valorDoRecebimento`): igual = nada a gravar;
    igual ao da regra = tira o ajuste do mês (a coluna fica vazia sem
    nenhum). A tela de edição já abre com o valor do mês (no mês que "não
    vem", com o valor da regra e o aviso "Este mês está marcado como não
    vem." — salvar esse valor em "Só este mês" traz o mês de volta). Mudar outro campo em "só
    este mês" é recusado. `mes` antes do começo da regra é recusado.
    **Apagar** = o mês "não vem": um ajuste `{ mes, valor: 0 }` em
    `valoresPorMes` (troca o ajuste que o mês já tinha), e não uma pausa —
    uma pausa de um mês (`{ desde, ate: desde + 1 }`) é igual a "Pausar" e
    depois "Retomar" no mês seguinte, então os dados não diriam qual foi.
    `naoVemNoMes(r, mes)` (`ocorrencias.ts`) diz se o mês "não vem";
    `recebimentosDoMes` deixa esse mês de fora (nada a receber, nada
    atrasado) e a aba Entradas mostra "não vem este mês" com "Voltar a
    receber" (`retomarRecebimento` no mês). Pausas antigas de um mês, de
    antes dessa mudança, continuam aparecendo como pausa ("Retomar").
  - **`proximos`** — a regra que vale em `mes` termina antes dele
    (`encerradoDesde = mes`, ou o fim que já tinha, se mais cedo) e uma
    regra nova, com a mudança e `origemId` = a antiga, começa em `mes` (os
    ajustes do mês de `mes` em diante vão junto, ou caem se o valor mudou —
    menos os "não vem", que vão junto sempre; os de antes de `mes` ficam na
    regra antiga).
    As regras da cadeia que começam depois de `mes` recebem a mesma
    mudança. Com `mes` ≤ o começo da regra, muda a regra no lugar (não cria
    regra antes dela). **Apagar** = encerrar a regra em `mes` e apagar as
    que vêm depois: nada de `mes` em diante.
  - **`todos`** — descrição, categoria, dono e empresa mudam todas as regras
    da cadeia; valor e dia, só a regra editada (sem os ajustes do mês dela,
    se o valor mudou — menos os "não vem", que ficam), como
    `CAMPOS_DA_SERIE` nas contas. **Apagar** =
    `apagadoEm` na cadeia inteira.
  - Mudar o valor nunca desfaz um "não vem": o mês apagado em "Só este mês"
    continua de fora (sem voltar como atrasado); para trazer de volta, é o
    "Voltar a receber" ou salvar o valor em "Só este mês" naquele mês.
- Mensagens: `'Esse recebimento ainda não valia nesse mês.'` ·
  `'Só este mês muda só o valor. Para mudar o resto, escolha "Este e os próximos" ou "Todos os meses".'`
- Grava: aba `recebimentos` (insere a regra nova e encerra a antiga, ou
  atualiza campos — `valoresPorMes`, `pausas`, `encerradoDesde`, `apagadoEm`);
  aba `entradas` (só o `recebimentoId` das que mudam de regra).
- Retorna: o recebimento salvo (em `proximos`, a regra nova que vale em `mes`).
- Desfazer: sim, quando apaga — em qualquer escopo.
- Escopo: `este` · `proximos` · `todos` (o padrão, como sem escopo).

```tsx
try {
  await acoes.salvarRecebimento({ ...recebimento, valor: novoValor }, 'proximos', mes)
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra salvar o recebimento.')
}
```

Exemplo (R$ 1.500 desde out/2026): dez "Só este mês" R$ 60 → nov 1.500, dez
60, jan 1.500; depois dez "Este e os próximos" R$ 70 → dez 70, jan 70, mai 70
(nov continua 1.500); apagar "Este e os próximos" em dez → nada de dez em
diante.

**`pausarRecebimento(recebimentoId: string, mes: Mes): Promise<Recebimento>`**

Pausa o recebimento a partir de `mes` (sem fim, até "Retomar") em toda regra
da cadeia que segue por `mes` (a que começa depois pausa desde o começo
dela).

- Regras: o recebimento precisa existir; regra já pausada nesse mês fica
  como está.
- Mensagens: `` `Recebimento ${recebimentoId} não encontrado` ``
- Grava: aba `recebimentos` (`pausas`).
- Retorna: o recebimento. Desfazer: não. Escopo: não se aplica.

**`retomarRecebimento(recebimentoId: string, mes: Mes): Promise<Recebimento>`**

Volta o recebimento a partir de `mes`, em toda a cadeia: a pausa que cobre
`mes` termina nele (ou some, se começava nele), as pausas sem fim que
começam depois somem e o `pausadoDesde` legado vira uma pausa em `pausas`.
Pausas de um mês só mais à frente ficam. Se `mes` "não vem" ("Só este mês"
apagado, ajuste de R$ 0), o ajuste do mês sai: é o "Voltar a receber" da aba
Entradas.

- Regras e mensagens: como `pausarRecebimento`.
- Grava: aba `recebimentos` (`pausas`, limpa `pausadoDesde`; `valoresPorMes`
  quando tira o "não vem").
- Retorna: o recebimento. Desfazer: não. Escopo: não se aplica.

```tsx
await (pausado ? acoes.retomarRecebimento(r.id, mes) : acoes.pausarRecebimento(r.id, mes))
```

**`receber(recebimentoId: string, mes: Mes, valor: Centavos, data: Data): Promise<void>`**

Marca um recebimento recorrente como recebido num mês: vira uma entrada
ligada a ele (mesma descrição, dono, categoria e empresa, se houver).

- Regras, em ordem: 1) o recebimento precisa existir e estar ativo; 2) esse
  mês não pode já ter sido marcado (entrada ativa ligada a esse recebimento e
  mês).
- Mensagens: `` `Recebimento ${recebimentoId} não encontrado` `` ·
  `'Esse recebimento já foi marcado neste mês.'`
- Grava: aba `entradas` — insere a entrada ligada (`recebimentoId`,
  `mesRecebimento`).
- Retorna: nada.
- Desfazer: não.
- Escopo: não se aplica.

```tsx
try {
  await acoes.receber(recebimento.id, mes, valorRecebido, hoje)
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra marcar como recebido.')
}
```

## Dívida (`divida.ts`)

**`salvarMovimentoDivida(movimento: ParaSalvar<MovimentoDivida>): Promise<MovimentoDivida>`**

Cria ou atualiza um movimento de dívida (empréstimo ou abatimento).

- Regras: `validarMovimento` — valor em centavos inteiros e maior que zero;
  com `parcelas` (empréstimo parcelado combinado), `parcelas` inteiro ≥ 1 e
  `primeiroVencimento` informado. Sem `parcelas`, é sem data (cumulativo).
- Mensagens: `'O valor precisa estar em centavos inteiros.'` ·
  `'O valor precisa ser maior que zero.'` ·
  `'O número de parcelas precisa ser um número inteiro maior que zero.'` ·
  `'Informe o primeiro vencimento.'`
- Grava: aba `movimentosDivida`.
- Retorna: o movimento salvo.
- Desfazer: sim, só quando a mudança é apagar um movimento ativo.
- Escopo: não se aplica.

```tsx
try {
  await acoes.salvarMovimentoDivida({ ...movimento, id: undefined })
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra salvar o movimento.')
}
```

**`devolucao(pessoaId: string, valor: Centavos, data: Data, escolha?: EscolhaDevolucao, conta?: ContaDaDevolucao): Promise<void>`**

Registra a devolução de uma pessoa: um abatimento na conta dela, alocado
pelo padrão (atrasados primeiro) ou pela `escolha` de quem está usando.

- Regras, em ordem: 1) o valor precisa ser maior que zero; 2) tem que haver
  uma única conta em aberto com essa pessoa depois de filtrar por `conta`
  (sentido e/ou credor) — sem nenhuma, recusa; com mais de uma, pede pra
  escolher; 3) a alocação (`alocarDevolucao`, em `pessoas.ts`) pode recusar
  se `escolha` não bater com o que falta.
- Mensagens: `'O valor precisa ser maior que zero.'` ·
  `'Não há nada em aberto com essa pessoa.'` ·
  `'Escolha a qual dívida essa devolução se refere.'` ·
  `'A divisão não fecha com o valor da devolução.'` ·
  `'A divisão passa do que falta.'` ·
  `` `O valor é maior que o que falta (${o que falta em reais}).` ``
- Grava: aba `movimentosDivida` — insere o abatimento (`tipo: 'abatimento'`,
  `descricao: 'Devolução'`) com a alocação calculada.
- Retorna: nada.
- Desfazer: não.
- Escopo: não se aplica.

Útil junto, mas não é uma ação de `AcoesContas` (é uma consulta pura,
exportada direto do domínio): `contaDaDevolucao(dados, pessoaId, mes, hoje,
qual?)` acha a conta em aberto que a devolução vai abater, e lança as duas
primeiras mensagens acima — dá pra chamar antes de `devolucao` pra, por
exemplo, listar as dívidas candidatas quando há mais de uma.

```tsx
try {
  await acoes.devolucao(pessoa.id, valorDevolvido, hoje)
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra registrar a devolução.')
}
```

## Empresa (`empresa.ts`)

**`salvarEmpresa(empresa: ParaSalvar<Empresa>): Promise<Empresa>`**

Cria ou atualiza uma empresa (sem regra própria além do "salvar" comum).

- Grava: aba `empresas`.
- Retorna: a empresa salva.
- Desfazer: sim, só quando a mudança é apagar uma empresa ativa.
- Escopo: não se aplica.

```tsx
try {
  await acoes.salvarEmpresa({ ...empresa, dasValor: novoValor })
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra salvar a empresa.')
}
```

**`marcarDasn(empresaId: string, ano: number, data: Data): Promise<void>`**

Marca a DASN do ano como entregue.

- Regras: se já existe entrega ativa pra essa empresa e ano, não grava nada
  (silencioso — não é erro).
- Grava: aba `entregasDasn` — insere a entrega (`empresaId`, `ano`,
  `entregueEm`).
- Retorna: nada.
- Desfazer: não.
- Escopo: não se aplica.

```tsx
try {
  await acoes.marcarDasn(empresa.id, ano, hoje)
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra marcar a DASN.')
}
```

## Cadastros (`cadastros.ts`)

**`salvarPessoa(pessoa: ParaSalvar<Pessoa>): Promise<Pessoa>`**

Cria ou atualiza uma pessoa (sem regra própria além do "salvar" comum).
Nome repetido é conferido pelas telas antes de chamar, sempre com
`pessoaComNome` / `limparNome` de `src/shared/domain/contas/nomes-de-pessoas.ts`
(mesmo nome sem acento/caixa = a mesma pessoa).

- Grava: aba `pessoas`.
- Retorna: a pessoa salva.
- Desfazer: sim, só quando a mudança é apagar uma pessoa ativa.
- Escopo: não se aplica.

```tsx
try {
  await acoes.salvarPessoa({ nome: 'Mãe' })
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra salvar a pessoa.')
}
```

**`salvarCategoria(categoria: ParaSalvar<Categoria>): Promise<Categoria>`**

Cria ou atualiza uma categoria.

- Regras: se a mudança é apagar uma categoria ativa, ela não pode estar em
  uso (conta, entrada ou recebimento ativos com essa `categoriaId`) — nesse
  caso, só pode ser escondida (`escondida: true`).
- Mensagens: `'Essa categoria está em uso. Esconda em vez de apagar.'`
- Grava: aba `categorias`.
- Retorna: a categoria salva.
- Desfazer: sim, só quando a exclusão é aceita (sem uso).
- Escopo: não se aplica.

```tsx
try {
  await acoes.salvarCategoria({ ...categoria, apagadoEm: hoje })
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra apagar a categoria.')
}
```

**`salvarConfig(config: Config): Promise<void>`**

Grava a configuração geral (saldo inicial, data de início). Diferente dos
outros, não tem `id`: vai inteira, fora do plano de escrita (não depende dos
dados nem de quem/quando) — o provider chama `contasService.salvarConfig`
separado do `gravarPlanoAtomico`.

- Regras: nenhuma.
- Grava: aba `Configurações`, fora do plano.
- Retorna: nada.
- Desfazer: não.
- Escopo: não se aplica.

```tsx
try {
  await acoes.salvarConfig({ saldoInicial: novoSaldo, dataInicio })
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra salvar a configuração.')
}
```

**`salvarTema(tema: Tema): Promise<void>`**

Define o tema de quem está usando: cria a preferência do e-mail dela, ou
muda só o campo `tema` de uma já existente. Tema igual ao atual não grava
nada.

- Regras: nenhuma recusa.
- Grava: aba `preferencias` — insere a preferência nova, ou atualiza o
  campo `tema` de uma ativa com o mesmo e-mail.
- Retorna: nada.
- Desfazer: não.
- Escopo: não se aplica.

```tsx
try {
  await acoes.salvarTema('floresta')
} catch (erro) {
  setErro(erro instanceof Error ? erro.message : 'Não deu pra salvar o tema.')
}
```

## Consultas usadas pelas telas

Não são ações (não gravam nada), mas as telas leem os números delas em vez de
somar por conta própria:

- **`aPagarDoMes(dados, mes, hoje)`** (`src/shared/domain/contas/a-pagar.ts`)
  — a aba "A pagar" da tela Contas: as parcelas fora de cartão do mês
  (inclusive o DAS; sem as anteriores ao início do uso do app) e a fatura de
  cada cartão ativo com algo lançado ou já paga. Cada item traz a situação
  (`estadoDaParcela` / `faturaDoMes`), os dias até o vencimento e, nas
  assinaturas acima da média, a crítica de `resumoDoMes(...).criticas`.
  Itens em aberto vêm por vencimento e os pagos no fim; `faltaPagar` soma o
  previsto dos em aberto e `jaPago` o que foi pago, com `pagas` de `total`.
  Parcela paga com o cartão fica na lista como paga ("paga com cartão", pelo
  valor previsto), mas **não** soma em `jaPago`: a compra gerada no cartão já
  conta na fatura (ex.: Luz R$ 200 paga com o cartão + fatura paga de R$ 255
  com ela dentro → "já pagos" R$ 255, não R$ 455).
- **`entradasDoMes(dados, mes, hoje)`**
  (`src/shared/domain/contas/entradas-do-mes.ts`) — a aba "Entradas" da tela
  Contas. `aReceber` (por vencimento): os recebimentos fixos do mês ainda não
  marcados (`recebimentosDoMes` sem entrada, com o valor do mês — o ajuste
  "Só este mês", se houver; `atrasado` = passou do dia, desde o início do
  uso do app) e, por pessoa de fora, o que ela deve devolver: a parte do mês
  (`esteMes` das contas `devem` dela em `contasPorPessoa`) e, só no mês de
  hoje, o atrasado de meses anteriores (`atrasadoAnterior`, a devolução
  quita o atrasado primeiro); `contas` traz cada dívida com o valor dela
  (mais de uma = quem deve aos dois do casal escolhe qual). `recebido` (por
  data): as entradas com data no mês ou que marcaram um recebimento deste
  mês (`noMes` = a data é do mês; `comNota` = ligada a uma empresa) e as
  devoluções (abatimentos `devem`) de pessoas de fora com data no mês —
  acerto entre o casal não aparece. `pausados`: recebimentos que valeriam no
  mês mas estão pausados. `naoVem`: os apagados "Só este mês" naquele mês
  (`naoVemNoMes`), fora do `aReceber`. `faltaReceber` soma o `aReceber`; `jaRecebido`
  soma só as entradas com data no mês (desde o início), **sem** devoluções.
  Por isso difere de propósito do "Entrou" do Resumo, que inclui as
  devoluções (elas entram no saldo). Na lista, as devoluções recebidas ficam
  num grupo próprio "Devoluções", abaixo das entradas: as entradas do mês
  acima dele batem com o "já recebidos" do topo.
- **`resumoDoMes(dados, mes, visao, hoje).atencao`**
  (`src/shared/domain/contas/resumo.ts`) — os itens de "Atenção" do Resumo.
  Ids: `contaId:indice` (conta vencida; o `contaId` pode ter ":", ex.: o DAS
  `das:emp-1`, então a tela separa pelo **último** ":"), `cartaoId:mes`,
  `recebimentoId:mes`, `pessoaId:credor` e `empresaId:ano`. Devolução
  atrasada entre o casal (quem deve é um e-mail do casal) fica fora da visão
  Casal (o casal não deve a si mesmo) e aparece na visão do credor.
- **`parteDaFaturaNaVisao(dados, cartao, fatura, visao, hoje)`** (`resumo.ts`)
  — a parte de uma visão (pessoa, `junto` ou `casal` = soma) na fatura, pela
  mesma conta da "Atenção" (cada compra para quem gastou no caixa, com
  estornos e ajuste). A seção Cartões do Resumo, na visão de uma pessoa ou do
  junto$, mostra só os cartões em que ela tem parte (> 0), com a parte e
  "de R$ {total}" ao lado.
- **`contasPorPessoa(dados, mes, hoje)`** (`pessoas.ts`) — `atrasado` só
  conta itens vencidos a partir de `config.dataInicio` (nada de antes do
  início do uso do app fica atrasado).

- **`contasPorPessoa(dados, mes, hoje)`** (`src/shared/domain/contas/pessoas.ts`)
  — as dívidas: uma conta por pessoa + sentido (`devemos`/`devem`) + credor
  (quem do casal), juntando os itens com data (parcelas de compras
  "Emprestado para" e de empréstimos parcelados) e o sem data. Traz `total`
  (o que falta), `devido` (tudo o que já entrou na conta antes dos
  abatimentos — o "de R$ Y" do "falta X de Y"), `esteMes`, `semData`,
  `atrasado`, `quitada`, os itens com data e os movimentos. Compra
  emprestada em assinatura só conta até o mês de `hoje` (nunca meses
  futuros); à vista e parcelada contam todas as parcelas. Por isso `total`,
  `devido`, `semData` e `atrasado` não dependem do `mes` escolhido — só
  `esteMes` (itens com data no `mes`). A aba Dívidas, a
  dívida por dentro e o "Abater/Recebi de volta" leem daqui;
  `alocarDevolucao(conta, valor, mes, escolha?)` mostra como um valor se
  divide (atrasados → do mês → futuros → sem data) e recusa com as mesmas
  mensagens de `devolucao`.

## Peças comuns de `comum.ts`

Peças que os comandos dos grupos acima montam por cima — usar antes de
reinventar a roda ao escrever um comando novo:

- **`ParaSalvar<T>`** — tipo de "o que salvar": sem `id` cria um registro
  novo, com um `id` existente atualiza. Parâmetro padrão de todo comando
  `salvarX`.
- **`ResultadoComando<T>`** — o que todo comando devolve: `plano`,
  opcionalmente `exclusao`, `valor` e `config`.
- **`PLANO_VAZIO`** — o plano que não grava nada (`{ inserir: {}, atualizar: [] }`).
  Use quando a regra do comando é "nada a fazer, sem erro" (ex.:
  `marcarDasn` já entregue, `salvarTema` com o mesmo tema).
- **`MENSAGEM_JA_PAGA`** — a string `'Essa conta já está paga.'`, pra não
  duplicar o texto em quem usa `garantirNaoPaga`.
- **`ativo(item)`** — `true` se o registro não tem `apagadoEm`. Use em todo
  filtro de "itens que valem" (`.filter(ativo)` ou `some/find` com ele).
- **`lista(dados, aba)`** — a lista de registros de uma aba de `DadosContas`
  (tipada como `Registro[]`), para código genérico sobre `AbaDeRegistros`.
- **`planoInserir(aba, item)`** — monta um `PlanoDeEscrita` que só insere
  `item` numa aba. Use quando o comando é puramente "criar algo novo" (ex.:
  um pagamento, um ajuste de fatura, uma entrada).
- **`diferencas(anterior, novo)`** — os campos que mudaram de um objeto pro
  outro (fora `id`/`criadoEm`/`criadoPor`); campo que sumiu vem como
  `undefined` (limpa a célula). Base de `montarSalvar` e de `editarRegra`.
- **`montarSalvar(dados, aba, item, agora)`** — o "salvar" padrão: cria (sem
  `id`, ou com um `id` que não existe) ou atualiza só os campos que mudaram
  de um registro existente; marcar `apagadoEm` num registro ativo vira
  `exclusao: true`. Use em todo `salvarX` sem regra extra de edição por
  escopo (cartão, entrada, recebimento, movimento de dívida, empresa,
  pessoa, categoria).
- **`aplicarSemMexerEmFaturaPaga(dados, plano, hoje)`** — aplica o plano e
  recusa (lança `Error`) se ele mudar o total de alguma fatura já paga; devolve
  os dados como ficam depois. Use sempre que o comando puder mexer numa
  compra de cartão (criar, editar, apagar, mover de data).
- **`garantirNaoPaga(parcela, dados, hoje)`** — lança `MENSAGEM_JA_PAGA` se a
  parcela já tiver um pagamento ativo. Use antes de criar um pagamento novo
  pra parcela fora de cartão.
- **`exigirValido(validacao)`** — vira `{ ok: false, mensagem }` num
  `Error(mensagem)`; não faz nada com `{ ok: true }`. Use com validações que
  devolvem esse formato em vez de lançar direto (ex.: `validarPagamentoFatura`,
  `validarAjuste`, em `faturas.ts`).
- **`novoPagamento(agora, alvo, valor, data)`** — monta um `Pagamento` novo
  feito agora por quem está usando. Use em todo comando que insere um
  pagamento (`pagarParcela`, `pagarFatura`).
- **`novoRegistro(agora)`** (reexportado de `editar-regra.ts`) — os campos
  `id`, `criadoEm`, `criadoPor` de um registro novo. `montarSalvar` já usa
  por baixo; use direto quando o comando monta o registro na mão (ex.:
  `receber`, `ajustarFatura`, `marcarDasn`).

## Como criar um comando novo

1. Escreva a função pura no arquivo do grupo certo em
   `src/shared/domain/contas/comandos/` (ou um grupo novo, se não encaixa em
   nenhum existente) — assinatura `(dados, ...pedido, agora) => ResultadoComando`,
   reaproveitando as peças de `comum.ts` em vez de montar o plano na mão.
2. Escreva os testes em
   `src/test/shared/domain/contas/comandos/<grupo>.test.ts`: cada regra
   recusada com a mensagem exata (`toThrow('...')`) e o plano certo pro
   caminho que passa.
3. Exporte a função (e os tipos que ela expõe) em `comandos/index.ts`.
4. Ligue a ação no provider (`contas-provider.tsx`): uma linha em `acoes`
   chamando `executar((d, agora) => comandos.minhaAcao(d, ..., agora))`.
5. Declare a assinatura em `AcoesContas` (`src/shared/contexts/contas/context.ts`).
6. Atualize este documento com o bloco da ação nova.
