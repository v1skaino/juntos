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
- **Sem negrito forte em lugar nenhum** (2026-12-11): peso máximo 600 (semibold) em títulos e
  no logo; texto de botão em 500 (medium); texto corrido em 400.
- **Logo: `junto$`** — tudo minúsculo, Figtree semibold (600), em marinho (em branco sobre as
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
- Tela de login: implementada a partir do protótipo aprovado (ver "Telas aprovadas"), numa
  tarefa própria, depois dos tokens e componentes.
- README ganha a seção **Manual de marca** com tudo acima, apresentado com amostras.

## Telas aprovadas (protótipos)

### Login — aprovado em 2026-12-11

Protótipo: `docs/prototipos/login.html`, opção **2. Maré subindo, depois respira**.

- Tela cheia em Coral 1, com quatro ondas clareando até a base (Coral 2, Coral 3, Coral 4,
  Fundo). Logo `junto$` grande em branco no terço superior e a frase "Tudo o que vence,
  num lugar só. Para vocês dois." em branco. Embaixo, botão marinho "Entrar com Google" e
  a linha "Suas contas ficam no seu Google Drive." em texto secundário.
- **Animação de abertura:** as ondas sobem da base uma atrás da outra (≈1,1 s cada,
  intervalo de 0,15 s, curva de desaceleração); o logo e a frase aparecem aos ~1 s e o
  botão aos ~1,25 s (fade + subida curta).
- **Depois da abertura:** cada camada desliza horizontalmente sem parar, devagar, em
  velocidades e sentidos alternados (16 s a 24 s por ciclo), dando profundidade.
- `prefers-reduced-motion`: tudo parado, direto no estado final.
- Mensagens de erro do login (ex.: permissão do Drive desmarcada) aparecem abaixo do
  botão.

### Primeiro acesso — aprovado em 2026-12-11

Protótipo: `docs/prototipos/primeiro-acesso.html` (versão B, continuação do login).
Estados secundários (criando, várias planilhas, planilha recusada) no protótipo de opções
do primeiro acesso, aplicados com o visual da versão B.

- Mesma cena do login: as ondas continuam respirando. Topo coral até a metade, saudação
  "Oi, {primeiro nome}." e "Falta só um passo: escolher onde as contas de vocês vão
  ficar." em branco. Embaixo, botão marinho "Criar a nossa planilha" e botão branco "Já
  recebi um convite", mais a linha "A planilha fica no Google Drive de quem cria.".
- **Transição login → primeiro acesso** (sem troca de tela): ao tocar em "Entrar com
  Google", o botão some e aparece um indicador de carregamento enquanto o Google responde.
  Com o login concluído, a parte clara sobe por baixo: cada camada sobe numa distância
  diferente (fundo mais, coral 2 menos), 1 s, curva suave, com atraso escalonado de
  ~80 ms entre camadas. O conteúdo do login sai (fade + sobe 16 px) e a saudação entra aos
  ~0,75 s; os botões entram por último (~0,95 s).
- Várias planilhas são permitidas (ex.: uma do casal e uma pessoal). Com mais de uma, o app
  pergunta qual usar e lembra a escolha; troca em Ajustes → Trocar planilha.
- `prefers-reduced-motion`: troca direta, sem movimento.

### Convite — aprovado em 2026-12-11

Protótipo: `docs/prototipos/convite.html` (versão A, tela própria). Estados "convite
enviado" e "e-mail não é Google" no protótipo de opções do convite.

- Topo de ondas do app com "Convidar para dividir as contas" em branco e voltar (‹).
  Campo "E-mail do Google da pessoa" e botão marinho "Enviar convite". Bloco "O que
  acontece depois" com 3 passos numerados (sequência real). No fim, botão discreto
  "Convidar depois" e a linha "Dá para convidar quando quiser em Ajustes.".
- Aparece logo depois de criar a planilha e também a partir dos Ajustes.
- **Transição primeiro acesso → criando → convite:** ao tocar "Criar a nossa planilha" os
  botões somem e entra "Criando a planilha…" com ondinhas deslizando. Ao concluir, as
  ondas sobem e viram o topo do app (1 s, camadas escalonadas ~80 ms, a mais clara
  primeiro), o conteúdo anterior sai e o convite entra por baixo em três partes (campo e
  botão ~0,85 s, passo a passo ~1 s, "Convidar depois" ~1,15 s).
- `prefers-reduced-motion`: troca direta.

### Ajustes — aprovado em 2026-12-11

Protótipo: `docs/prototipos/ajustes.html` (versão B, o casal em destaque).

- Topo de ondas mais alto. "Ajustes" em branco; no centro, as iniciais das duas pessoas
  em círculos (marinho e coral, borda branca, sobrepostos 16 px), "Lucas e Yasmin" e
  "dividindo a planilha Junto$". Botões "Convidar" (marinho) e "Abrir no Drive" (branco).
  Lista de quem tem acesso (Você/Dono, Yasmin/Editora em verde), lista com "Trocar
  planilha", "Instalar na tela de início" e "Versão x.y.z" (com "Atualizar" quando houver
  versão nova), e "Sair da conta" em vinho.
- Com uma pessoa só (sem convite aceito), mostra uma inicial e o convite fica em destaque.
- **Animação ao abrir** (pela aba Ajustes): as ondas descem do topo compacto para o alto
  (0,9 s, escalonadas ~60 ms); as iniciais chegam uma de cada lado e se encontram (0,7 s,
  leve ultrapassagem, a partir de ~0,45 s); nome aos ~0,75 s; botões, listas e "Sair"
  entram em sequência (~0,85 s a 1,2 s).
- `prefers-reduced-motion`: troca direta.

### Resumo — aprovado em 2026-12-11

Protótipo: `docs/prototipos/resumo.html`.

- Topo de ondas: logo `junto$` à esquerda e seletor de mês ("Dezembro ▾") à direita;
  "Saldo do mês" com o valor grande, "Entrou" e "Saiu" embaixo; seletor de visão
  **Casal | Lucas | Yasmin | junto$** em faixa branca com o ativo preenchido em marinho.
- **Sem cards**: seções direto no fundo, separadas por linhas finas (divisória), e só
  depois das ondas (nada sobre as curvas). Ordem: Precisa de atenção, Saldo acumulado
  (barras dos últimos meses, verde/vinho), Cartões (fatura, situação, limite em barra),
  Quem gastou (barra única + legenda), Juros (mês e ano), Por categoria, Dívidas.
- **Barra de navegação curva**: recorte no centro com o botão "+" redondo em Coral 1;
  abas Resumo e Contas à esquerda, Cartões e Ajustes à direita.

### Cartões e fatura — aprovado em 2026-12-11

Protótipo: `docs/prototipos/cartoes.html` (lista, fatura, ajustar valor, pagar fatura).

- Lista: topo com total das faturas do mês e limite livre somado; cada cartão com chip de
  cor, apelido, dono e final, situação da fatura, valor, barra de limite; arquivados
  embaixo; "+ Novo cartão".
- Detalhe do cartão mostra **quanto do limite está emprestado** a outras pessoas (ex.:
  "R$ 3.000 do limite estão emprestados"), com a lista por pessoa. (Lucas, 2026-12-11)
- Fatura: troca de mês por setas, total grande, situação e datas (fecha/vence), botões
  "Pagar fatura" (marinho) e "Ajustar valor" (branco); lista de itens com etiqueta do dono
  (e de "Emprestado para", quando houver), estorno em verde, "Outros (não lançado)";
  total por pessoa no fim.
- Ajustar valor: lançado até agora, valor do banco, a diferença é "Outros" ou "Juros e
  encargos".
- Pagar fatura: valor e data; aviso "R$ X a mais: entra como juros"; nunca menor que o
  total.

### Regra geral: transições animadas entre telas (Lucas, 2026-12-11)

Toda troca de tela é animada: a cena das ondas muda de pose (quando a pose muda) e o
conteúdo da tela nova entra em sequência (fade + subida curta, ~0,2–0,4 s entre blocos),
como nos protótipos de login, primeiro acesso, convite e ajustes. Telas que mantêm a
mesma pose (ex.: lista de cartões → fatura) trocam só o conteúdo: o de saída some
(~0,2 s) e o de entrada sobe em sequência. Sempre respeitando "reduzir movimento".

### Cadastro — aprovado em 2026-12-11

Protótipo: `docs/prototipos/cadastro.html` (menu do "+", nova conta, novo cartão).

- **"+"**: escurece a tela e sobe uma folha com topo curvo "O que você quer lançar?":
  Conta ou compra, Entrada, Recebimento fixo, Dívida sem data, Cartão. O "+" gira 45° e
  vira fechar.
- **Nova conta**: valor grande nas ondas; À vista / Parcelada / Assinatura; descrição;
  parcelas ("10x de R$ 300") e "Já paguei N de M"; de quem é, categoria, pagamento (sem
  cartão / cartões) e **Emprestado para** em pílulas (pessoas já cadastradas + "+ Nova
  pessoa", com sugestão ao digitar para evitar duplicadas); data editável (calendário do
  sistema) com explicação ao vivo da fatura e das parcelas; sem cartão o campo vira
  "Vencimento" (padrão dia 10 do mês seguinte).
- **Novo cartão**: prévia do cartão no topo que acompanha o preenchimento; apelido, cor,
  dono, fecha dia, vence dia, limite, 4 últimos números (opcional, com aviso).

### Contas — aprovado em 2026-12-11

Protótipo: `docs/prototipos/contas.html`.

- Topo: "Contas", seletor de mês, "Falta pagar" grande e quanto já foi pago. Seletor
  **A pagar | Entradas | Dívidas**.
- A pagar: linhas com dia, nome, situação (vencida/vence em N dias/% acima da média),
  dono, valor e **quadradinho para marcar paga na própria lista**; pagas esmaecidas no fim
  com "paga por {pessoa}".
- Detalhe: valor e data do pagamento ("a mais = juros, a menos = desconto"), "Marcar como
  paga", "Pagar com cartão", histórico dos últimos meses (explica o "acima da média"),
  "Apagar conta".
- Pagar com cartão: cartão, vezes, total no cartão, aviso de juros e "o que vai
  acontecer" antes de confirmar.
- Entradas: "A receber" em cima (recebimentos fixos e devoluções do mês, com "Recebi";
  atrasados em vinho) e "Recebido" embaixo (tudo que entrou no mês, inclusive avulsas,
  com check verde).

### Empresa, notas e impostos — aprovado em 2026-12-11

Protótipo: `docs/prototipos/empresa.html` (minha empresa, entrada com nota, nova empresa).

- Minha empresa (em Ajustes): seletor de ano; notas emitidas no ano grande; % do limite
  anual com barra; barras de notas por mês (mês atual em Coral 2) e média; grade de 12
  meses do DAS (verde pago, coral pago com juros, branco em aberto), pago no ano e juros
  de imposto; DASN-SIMEI por ano (entregue / entregar a partir de jan do ano seguinte).
- Entrada: interruptor "Com nota fiscal" → empresa e número da nota (opcional).
- Nova empresa: nome, dono, CNPJ opcional, DAS (valor, dia), limite anual opcional.

### Regra: editar/apagar o que se repete (Lucas, 2026-12-11)

Ao salvar a edição (ou apagar) de conta parcelada, assinatura ou recebimento fixo, o app
pergunta depois do "Salvar", mostrando o que mudou: **Só este mês / Este e os próximos /
Todos os meses**. "Todos" nunca altera pagamentos já registrados (valor pago continua);
nome, categoria e dono mudam em tudo. Conta à vista não pergunta.

### Dívidas — aprovado em 2026-12-11

Protótipo: `docs/prototipos/dividas.html` (aba Dívidas, dívida com o Pai, abater, Mãe da
Yasmin).

- Aba Dívidas (em Contas): topo "Vocês devem" e "Devem pra vocês"; grupos "Vocês devem"
  (falta X de Y, barra verde de progresso, último abatimento) e "Devem pra vocês" (total,
  "R$ X este mês", para quem deve); quitadas no fim.
- Dívida por dentro: falta pagar em destaque, barra, "Abater" e "Aumentar dívida",
  histórico (empréstimos com descrição e data, abatimentos em verde).
- Abater: valor grande, data, confirmação "depois disso, falta X; conta como gasto de
  {mês}".
- Pessoa que deve: total, "vence este mês", "Recebi de volta", compras emprestadas e
  devoluções.

### Temas de cor (Lucas, 2026-12-12)

O app tem **7 temas**, com **Coral como padrão**. Cada pessoa escolhe o seu em **Ajustes →
Aparência** (prévia das ondas de cada tema; trocar anima as ondas para as cores novas). A
escolha é **por pessoa** e fica salva na planilha (acompanha a pessoa em qualquer
aparelho); o tema da Yasmin não muda o do Lucas. *(por pessoa: decisão do Claudio)*

| Tema | Onda 1 (topo) | Onda 2 | Onda 3 | Onda 4 | Botão / texto forte |
|---|---|---|---|---|---|
| **Coral (padrão)** | `#E5604D` | `#EE8463` | `#F6B394` | `#FCE3DA` | `#2E3A59` |
| Petróleo | `#0F4C5C` | `#2A7F8F` | `#7FB3BB` | `#D3E6E8` | `#0F4C5C` |
| Verde floresta | `#2F5D3A` | `#5E8C5A` | `#9BBE92` | `#DCE8D6` | `#2F5D3A` |
| Ameixa | `#4B2E5C` | `#8A5A9E` | `#C3A3D1` | `#ECE0F1` | `#4B2E5C` |
| Grafite com lima | `#2B2D33` | `#4A4E58` | `#A9ADB6` | `#E3E4E7` | `#2B2D33` |
| Índigo | `#2B2F7A` | `#4E55C2` | `#A7ACE6` | `#DFE1F6` | `#2B2F7A` |
| Verde-água | `#2F8E82` | `#5BAFA3` | `#9FD3CB` | `#CFE8E4` | `#2F8E82` |

- Fundo das telas segue o tom claro de cada tema (como nas prévias aprovadas: Coral
  `#FBF7F5`; os demais, o off-white da própria prévia).
- **Cores de situação continuam fixas** (vencida `#A63446`, paga `#3B8C6E`) em todos os
  temas. Nos temas verdes, "paga" vem sempre com o ✓ e o texto "paga", para não depender
  só da cor.
- Implementação: as cores da marca viram variáveis CSS por tema (`data-tema` na raiz);
  as ondas, o "+", botões e seletores leem essas variáveis — nada de hex fixo em
  componente.

## Deixado para quem construir

- Geração dos PNGs a partir do SVG (script existente do PWA ou novo).
- Raio exato dos cantos (sugestão: 16 px em botões, 20 px em superfícies).
