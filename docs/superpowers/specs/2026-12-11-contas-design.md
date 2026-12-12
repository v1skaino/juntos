# Contas do junto$ — design

Data: 2026-12-11 · **Aprovado pelo Lucas em 2026-12-12**
Escopo: o produto em si — cartões, contas, faturas, pagamentos, entradas, recebimentos
fixos, empresas/notas/impostos, categorias e o resumo. A infraestrutura (login, planilha,
convite) e a marca já estão definidas em `2026-12-11-infra-design.md` e
`2026-12-11-identidade-visual-design.md`.

## Intenção

O casal (Lucas e Yasmin) quer **controle do dinheiro sem estresse**: saber quanto entrou,
quanto saiu, se está sobrando ou faltando, onde está indo o dinheiro, o que está
atrasado e quanto estão perdendo com juros — separando o que é de cada um e o que é do
casal. Um ponto que pesa: às vezes falta dinheiro e uma conta é paga no crédito, o que
gera juros; o app precisa deixar isso visível. O Lucas também quer acompanhar as notas
fiscais e os impostos da própria empresa (MEI).

## Metas

- Cadastrar cartões, contas (à vista, parceladas, assinaturas), entradas, recebimentos
  fixos e empresas, com categorias.
- Faturas de cartão calculadas sozinhas pelo dia de fechamento e vencimento.
- Pagar e receber com valor real: juros e desconto registrados.
- Resumo mensal com saldo do mês e acumulado, por pessoa e do casal, histórico em gráfico,
  juros, contas críticas, gastos por categoria, cartões e atrasos.
- Notas emitidas pela empresa mês a mês e no ano; impostos (DAS) e declaração anual (DASN).
- Tudo editável e apagável sem perder histórico por acidente.

## Fora do escopo

- Dividir despesas entre o casal automaticamente (só empréstimos marcados entram, ver
  "Empréstimos").
- Importar extrato/OFX ou integrar com banco.
- Notificações push de vencimento.
- Emitir nota fiscal ou calcular imposto além de somar/acompanhar.
- Vários usuários além do casal (o app segue em modo de teste, fechado para os dois).

## Anti-metas

- Dado sensível de cartão (número completo, CVV, validade, senha). No máximo os 4 últimos
  dígitos, opcionais.
- Contar o mesmo dinheiro duas vezes (ex.: compra no cartão e fatura do cartão).
- Algo sumir sem querer: toda exclusão confirma e oferece "Desfazer".
- Alarme e susto: atraso e juros aparecem com clareza, em vinho, sem vermelho gritante
  (regras da marca).
- Precisar mexer na planilha à mão.

## Conceitos e regras (decididos com o Lucas)

### Pessoas e "de quem é"

Todo gasto, entrada e recebimento tem um **dono**: uma das pessoas ou **junto$** (do
casal). As pessoas são as que têm acesso à planilha (hoje Lucas e Yasmin); antes do
convite ser aceito, só "você" e "junto$". *(decisão do Claudio)*

**Decisão do Lucas:** o dono é **só uma separação de quem gastou** — existe **um saldo
só, do casal**. "Quem gastou" mostra quanto do que saiu foi do Lucas, da Yasmin e do
junto$. Vale o **dono da compra, não o dono do cartão**: uma conta junto$ no cartão do
Lucas entra na fatura e no limite do cartão do Lucas, mas conta como gasto junto$. Não há
"quem deve para quem".

### Cartões

- Campos: apelido, cor, 4 últimos dígitos (opcional), **dono** (Lucas ou Yasmin),
  **dia de fechamento**, **dia de vencimento**, **limite total**.
- **Fatura**: o conjunto de parcelas que caem naquele cartão num mês. Situações: aberta
  (antes do fechamento), fechada (aguardando pagamento), vencida (passou do vencimento sem
  pagar), paga.
- **Em qual fatura cai uma compra** (automático): compra **antes** do dia de fechamento
  entra na fatura que fecha nesse ciclo; no dia do fechamento ou depois, na seguinte (ver
  "mês da fatura" abaixo). Parcelas seguintes nas faturas seguintes. A data de uma parcela
  pode ser corrigida à mão naquela compra.
- **Limite disponível** = limite total − soma de todas as parcelas ainda não pagas
  naquele cartão (a compra inteira ocupa o limite e libera conforme as faturas são pagas),
  incluindo compras "Emprestado para". O cartão mostra também **quanto do limite está
  emprestado** a outras pessoas, por pessoa.
- **Ajustar valor da fatura**: o usuário informa o valor real do banco; só aceita **igual
  ou maior** que a soma lançada. A diferença vira o item **"Outros (não lançado)"**,
  categoria Outros, dono = dono do cartão. Ao ajustar, dá para dizer se a diferença é
  **"Outros"** ou **"Juros e encargos"** (aí entra no relatório de juros). *(decisão do
  Claudio)* Se depois lançar uma compra daquela fatura, o
  "Outros" diminui e o total continua o ajustado (nunca negativo; se a soma lançada passar
  do ajustado, o "Outros" vai a zero e o total passa a ser a soma).
- **Mês da fatura = mês do vencimento.** Compra feita **no dia do fechamento ou depois**
  cai na fatura seguinte. Vencimento: se o dia de vencimento configurado for **maior** que
  o de fechamento, vence no **mesmo mês** do fechamento; senão, no **mês seguinte**
  (datas ajustadas ao fim do mês). Assim cada fechamento tem uma fatura própria, mesmo em
  cartões como "fecha 30, vence 31". *(decisão do Claudio — evita vencimento antes do fechamento em cartões que
  fecham dia 25 e vencem dia 5)*
- **Pagar a fatura** paga todas as parcelas dela. Valor pago maior que o total = **juros**
  da fatura. **Não existe pagamento parcial de fatura** (decisão do Lucas: não costumam
  fazer; se acontecer, o resto é lançado como uma conta nova). O app não aceita pagar
  fatura com valor menor que o total.
- Compra lançada numa fatura **já paga** só é aceita se couber no "Outros" do ajuste
  (reduz a diferença); fora isso o app recusa e pede para desmarcar o pagamento da fatura
  antes. O mesmo vale para editar, apagar ou mover compra, mudar os dias do cartão, ajustar
  a fatura ou pagar algo com cartão numa fatura já paga. *(decisão do Claudio, revista na
  implementação: aceitar deixava o total da fatura diferente do valor pago)*
- **Estorno/crédito**: item de valor negativo numa fatura. *(decisão do Claudio)*
- Cartão com compras não pode ser apagado; pode ser **arquivado** (some dos cadastros
  novos, histórico fica).

### Contas (gastos)

- Campos: descrição, valor, categoria, dono, cartão (opcional), data, tipo.
- Tipos:
  - **À vista**: uma parcela.
  - **Parcelada**: valor total e número de parcelas (o app divide; pode-se informar o
    valor de cada parcela). Parcelas no mesmo dia dos meses seguintes.
  - **Assinatura**: repete todo mês sem fim; pode ser **cancelada a partir de um mês**
    (dali em diante some, histórico fica).
- **Data**: sem cartão, padrão **dia 10 do mês seguinte** ao cadastro, editável. Com
  cartão, a data da compra (padrão hoje) e a fatura é calculada.
- **Parcelamento já em andamento**: no cadastro, "já paguei N de M" — o app começa da
  parcela N+1. Nada anterior ao **início do uso do app** (data do saldo inicial) conta
  como atrasado nem ocupa limite. *(decisão do Claudio)*
- **Pagar** (conta sem cartão): marcar paga (valor previsto) ou informar o valor pago;
  **a mais = juros**, **a menos = desconto**. Fica registrado **quem marcou** ("Paga por
  Yasmin"). Dá para **desmarcar**.
- **Pagar com cartão**: numa conta sem cartão, escolher cartão, número de vezes e o total
  que ficou no cartão. O app marca a parcela como paga **via cartão**, cria uma compra no
  cartão "{descrição} (pago com cartão)" nesse total e parcelas (mesma categoria e dono
  da conta original), e marca **juros = total no cartão − valor da parcela** (zero se
  igual). O gasto não é contado duas vezes: a parcela original vale **zero no saldo**
  (paga via cartão) e o dinheiro sai quando as faturas são pagas. Os juros são **só uma
  marcação para o relatório**, no mês em que o "pagar com cartão" foi feito — não saem do
  saldo de novo. Desmarcar a parcela original apaga a compra gerada no cartão (com
  confirmação). *(decisões do Claudio)*
- **Editar/apagar** parcelada ou assinatura pergunta: só esta / esta e as próximas / todas.

### Dívidas sem data ("a perder de vista") — decidido com o Lucas

- **Uma dívida por pessoa** (as mesmas pessoas do "Emprestado para"). Cadastro do
  primeiro empréstimo: valor, com quem (pessoa), para quê, data, dono. Categoria
  **Dívidas**. Sem vencimento, sem parcelas.
- **Cumulativa**: novo empréstimo da mesma pessoa soma à dívida existente ("Aumentar
  dívida", ou o "+" avisando "Você já tem uma dívida com {pessoa}. Somar a ela?"). Cada
  empréstimo é uma linha (descrição, data, valor); abatimentos descontam do total.
- **Abater**: qualquer valor, na data informada (padrão hoje), quando quiser. Cada
  abatimento é **gasto no mês em que foi feito** e sai do saldo.
- Mostra "Falta R$ X de R$ Y", barra de progresso e histórico dos abatimentos. **Nunca
  fica atrasada** e não entra no "a pagar do mês".
- **Aumentar dívida**: soma ao total (pegou mais emprestado), sem criar outra dívida; não
  mexe no saldo.
- No Resumo (Casal e visão do dono), linha discreta "Dívidas: R$ X".
- Zerou → **quitada**, vai para o histórico. Abatimentos podem ser desfeitos.
- O sentido contrário (alguém que deve para o casal) **não** entra agora.

### Conta por pessoa (dívidas e empréstimos juntos) — decidido com o Lucas

- Para cada pessoa existe **uma conta** em cada sentido ("vocês devem a ela" / "ela deve a
  vocês"), juntando dois tipos de item:
  - **Com data**: parcelas de compras "Emprestado para" e **empréstimos parcelados
    combinados** (ex.: "Mãe da Yasmin: R$ 500 em 3x, todo dia 10" — cadastrados na dívida
    com número de parcelas e 1º vencimento; o valor é dividido como nas contas). Vencem na
    data; aparecem todo mês "a receber"/"a pagar"; se passar sem pagar, **atrasado**.
  - **Sem data** (cumulativo): empréstimos avulsos; pagos quando der, nunca atrasam.
- Tela da pessoa: total, **"Este mês"** (itens com data no mês) e **"Sem data"**.
- **Pagamento/devolução**: por padrão o valor quita **primeiro o com data atrasado**
  (mais antigo primeiro), depois **o do mês**, depois os **com data futuros**, e só o resto
  abate o **sem data** *(ordem revista pelo Claudio na implementação)*; o usuário pode escolher onde abater antes de confirmar.
  Pagamento menor que a parcela do mês deixa o restante em aberto (atrasa após o
  vencimento).
- Vale nos dois sentidos (ex.: dívida com o Pai também pode ter itens com data).
- Resumo: "este mês" = só itens com data no mês; "no total" = tudo.

### Visões por pessoa no Resumo — decidido com o Lucas

- Seletor **Casal | Lucas | Yasmin | junto$** logo abaixo dos valores do cabeçalho.
- Casal: saldo do mês, entrou, saiu, saldo acumulado.
- Pessoa: "Do que entrou para {pessoa}, sobrou" = entradas dela − gastos dela; entrou e
  gastou. Sem saldo acumulado (o dinheiro é um só).
- junto$: só os gastos do casal.
- Toda a tela abaixo (atenção, categorias, juros, críticas, dívidas) segue o filtro.

### Empréstimos ("Emprestado para") — decidido com o Lucas

- Campo opcional numa compra (no cartão ou não): **"Emprestado para"** — uma **pessoa de
  fora** (cadastro só com nome, sem acesso ao app, ex.: "Mãe da Yasmin") ou uma das
  pessoas do casal. Só vira dívida quando marcado (nunca automático).
- **Pessoa de fora**: a compra entra na fatura e no limite do cartão normalmente, mas
  **não conta como gasto do casal** nem em "quem gastou"; vai para a categoria
  **Emprestado**. Cria "{pessoa} deve R$ X para {dono do cartão}". **"Recebi de volta"**
  (total ou parcial, data) devolve o dinheiro ao saldo, sem contar como entrada nos
  relatórios de entradas.
- **Entre o casal**: a compra continua sendo gasto de quem foi marcado (ex.: Lucas), e
  cria "Lucas deve R$ X para Yasmin". **"Acertei"** registra o acerto e **não mexe no
  saldo do casal**.
- **"Quem deve"** aparece no Resumo e em Ajustes, com a lista de compras e devoluções de
  cada pessoa.
- **Seção "Dívidas" no Resumo** (decidido com o Lucas): "Vocês devem" (dívidas sem data,
  quanto falta) e "Devem pra vocês" (por pessoa: **este mês** = parcelas de compras
  emprestadas que caem na fatura do mês selecionado, e **no total** = tudo que falta
  devolver). Passou o vencimento da fatura sem devolver a parte do mês → linha em vinho.
  Segue o seletor de visão (Casal mostra tudo; pessoa mostra só o dela).
- Isto substitui o "fora do escopo: dividir despesas" apenas para empréstimos marcados;
  rateio automático de contas junto$ continua fora.

### Entradas e recebimentos fixos

- **Entrada**: valor, data (padrão hoje, editável), dono, categoria de entrada, e
  opcionalmente **com nota fiscal** (empresa e número da nota). Conta no saldo na data.
  Atalho **"Repetir"** copia uma entrada anterior, permitindo mudar o valor.
- Não existe "entrada prevista": só conta o que foi cadastrado.
- **Recebimento fixo** ("a receber"): descrição (ex.: cliente), valor, **dia do mês**,
  dono, categoria, empresa/nota opcional. Todo mês aparece "a receber"; **"Recebi"**
  (valor real opcional) gera a entrada daquele mês; dá para desmarcar, pausar e encerrar.
  Passou do dia sem receber → **atrasado**, aparece no resumo ("Cliente X, R$ 1.500,
  desde dia 5") para lembrar de cobrar.

### Empresas, notas e impostos

- **Empresa própria**: nome, dono, CNPJ (opcional), **imposto mensal (DAS)** com valor e
  dia de vencimento, **limite anual opcional** (valor digitado pelo usuário).
- **Notas**: são as entradas/recebimentos ligados àquela empresa (o número da nota é
  opcional; tudo que entra pela empresa conta no limite). *(revisto pelo Claudio na
  implementação)* Tela da
  empresa: total **mês a mês** (gráfico de barras) e **total do ano**, com o limite anual
  se houver ("R$ 62.000 de R$ X, 77%").
- **DAS**: aparece todo mês como conta a pagar (categoria Impostos, dono = dono da
  empresa), funcionando como assinatura ligada à empresa; pagar com valor real registra
  juros. Valor muda a partir de um mês. Tela da empresa mostra impostos pagos no ano,
  juros de imposto e meses em aberto.
- **DASN-SIMEI**: um item por ano ("DASN-SIMEI 2026: entregue?"), marcado à mão. Sem
  marcar, aviso no resumo a partir de janeiro do ano seguinte. (O prazo costuma ser 31 de
  maio do ano seguinte; o app não depende dessa data, só avisa.)

### Categorias

- Gasto: Moradia, Contas da casa, Alimentação, Mercado, Mobilidade, Saúde, Lazer,
  Assinaturas, Compras, Educação, Pets, Impostos, Dívidas, Emprestado, Outros.
- Entrada: Salário, Freela, Bônus, Prêmio, Reembolso, Rendimento, Outros.
- O casal pode criar categorias e esconder as que não usa; categoria em uso não é
  apagada, só escondida.

### Saldo

- **Saldo inicial** informado no primeiro uso (pode ser zero).
- **Saldo do mês** = entradas do mês − gastos pagos no mês (inclui juros, menos
  descontos). Lucro se positivo, prejuízo se negativo.
- **Saldo acumulado** = saldo inicial + soma dos saldos dos meses até o atual.
- Gasto "pago" no mês: parcela paga fora de cartão no mês, ou fatura de cartão paga no mês
  (o valor da fatura entra no mês do pagamento dela, não no mês de cada compra).

### Resumo (tela inicial)

- Mês atual com troca de mês: entrou, saiu, saldo do mês (lucro/prejuízo), saldo
  acumulado.
- Separação Lucas / Yasmin / junto$.
- Gráfico dos últimos meses (saldo do mês, positivo/negativo).
- **Atenção**: contas vencidas, recebimentos atrasados, faturas fechadas a vencer, DASN
  pendente.
- **Juros**: do mês e do ano ("quanto economizaria").
- **Contas críticas**: conta recorrente/assinatura ou categoria com valor do mês **mais de
  20% acima da média dos últimos 3 meses**.
- **Mês de referência**: categorias e contas críticas usam o **mês de vencimento** de cada
  parcela (para compras no cartão, o mês da fatura). O saldo usa o mês em que o dinheiro
  saiu (pagamento). *(decisão do Claudio)*
- **Cartões**: situação da fatura (aberta e quando fecha / fechada e quando vence /
  vencida / paga) e limite disponível; tocar abre a fatura.
- Gastos por categoria.

### Exclusão e edição

- Toda exclusão confirma e mostra **"Desfazer"** por alguns segundos.
- Parcelada/assinatura: só esta / esta e as próximas / todas.
- Editar conta paga mantém o pagamento; mudar o valor recalcula juros/desconto.

## Abordagens consideradas (como guardar na planilha)

| Abordagem | Prós | Contras |
|---|---|---|
| Uma linha por parcela/mês, tudo materializado | Planilha legível mês a mês | Assinaturas e recebimentos infinitos exigem gerar linhas; risco de duplicar com os dois usando ao mesmo tempo; editar "todas" mexe em muitas linhas |
| **Regras + acontecimentos (escolhida)** | Assinaturas/recebimentos infinitos sem gerar linhas; "esta e as próximas" é mudar a regra; nada duplica | A visão mês a mês existe no app, não pronta na planilha |
| Fórmulas do Sheets calculando | Totais visíveis no Sheets | Frágil, difícil de testar e de migrar |

Decisão do Lucas: **regras + acontecimentos** — "o app é feito para não ter que mexer na
planilha".

## Como fica (o que foi decidido do "como")

- Cada coisa cadastrada é uma **regra** numa aba (Cartões, Contas, Entradas, Recebimentos
  fixos, Empresas, Categorias, Configurações); o que acontece é um **evento** numa aba
  (Pagamentos/recebimentos, Ajustes de fatura, Exceções de parcela, DASN). O app calcula
  parcelas, faturas e saldos ao abrir.
- Toda linha tem id único (gerado no app), data de criação e quem criou; exclusão é
  marcação (`apagado_em`), para permitir desfazer e não quebrar histórico.
- Mudanças de estrutura sobem `schemaVersion` e migram ao abrir (regra da infra).
- Escritas concorrentes (os dois ao mesmo tempo) não podem perder dados: só acrescentar
  linhas novas ou atualizar a linha da própria regra pelo id.

## Telas (a prototipar antes de implementar)

Resumo (tela inicial), Cartões e Fatura (com ajuste e pagamento), Nova conta / editar
conta, Pagar (inclui pagar com cartão), Entradas e Recebimentos fixos, Empresa (notas,
DAS, DASN), Categorias, e a barra de navegação final. Marca e animações seguem o manual.

## Deixado para quem construir

- Nomes exatos de abas e colunas, e formato dos ids.
- Arredondamento das parcelas (sugestão: diferença de centavos na primeira).
- Tamanho do histórico do gráfico (sugestão: 6 meses).
- Estratégia de leitura (ler tudo ao abrir e cachear em memória; volume do casal é
  pequeno).
