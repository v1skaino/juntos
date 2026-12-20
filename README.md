# Junto$

Aplicativo para dividir contas em grupo, usando o Google Sheets do próprio
usuário como banco de dados (via login do Google e a conta dele no Drive).

- App: https://v1skaino.github.io/juntos/
- Stack: Vite + React + TypeScript, Tailwind, shadcn/ui.
- Node: versão fixada em `.nvmrc` (Node 22).

## Manual de marca

Identidade visual do junto$: paleta, tipografia, logo, ícone, ondas, temas de
cor, barra de navegação, transições, cores de situação e tom de voz. Vale para
toda a base do app. A paleta abaixo é a do tema Coral (o padrão); os outros
temas estão em "Temas de cor".

### Paleta

| Amostra                                                                                              | Nome             | Hex       | Uso                                  |
| ---------------------------------------------------------------------------------------------------- | ---------------- | --------- | ------------------------------------ |
| <img src="public/brand/swatches/coral-1.svg" width="90" height="30" alt="Coral 1">                   | Coral 1          | `#E5604D` | Onda de cima, cor principal da marca |
| <img src="public/brand/swatches/coral-2.svg" width="90" height="30" alt="Coral 2">                   | Coral 2          | `#EE8463` | Segunda onda                         |
| <img src="public/brand/swatches/coral-3.svg" width="90" height="30" alt="Coral 3">                   | Coral 3          | `#F6B394` | Terceira onda                        |
| <img src="public/brand/swatches/coral-4.svg" width="90" height="30" alt="Coral 4">                   | Coral 4          | `#FCE3DA` | Onda de baixo, fundos suaves         |
| <img src="public/brand/swatches/marinho.svg" width="90" height="30" alt="Marinho">                   | Marinho          | `#2E3A59` | Texto e botões principais            |
| <img src="public/brand/swatches/fundo.svg" width="90" height="30" alt="Fundo">                       | Fundo            | `#FBF7F5` | Fundo das telas                      |
| <img src="public/brand/swatches/vencida.svg" width="90" height="30" alt="Vencida">                   | Vencida          | `#A63446` | Cor de situação: conta vencida       |
| <img src="public/brand/swatches/paga.svg" width="90" height="30" alt="Paga">                         | Paga             | `#3B8C6E` | Cor de situação: conta paga          |
| <img src="public/brand/swatches/texto-secundario.svg" width="90" height="30" alt="Texto secundário"> | Texto secundário | `#6B7287` | Legendas, datas, texto de apoio      |
| <img src="public/brand/swatches/divisoria.svg" width="90" height="30" alt="Divisória">               | Divisória        | `#F0E6E1` | Linhas e bordas sutis                |

As cores de situação (Vencida e Paga) são de propósito diferentes do coral
da marca, para não confundir "cor da marca" com "estado da conta" — nenhuma
das duas usa vermelho de alarme.

### Fonte

Família única: **Figtree** (`@fontsource-variable/figtree`), instalada no
projeto e usada offline, sem chamar o Google Fonts. Números são sempre
tabulares (alinhados em coluna), em qualquer parte do app.

**Sem negrito forte em lugar nenhum:** peso máximo 600 (semibold), usado só
em títulos e no logo; texto de botão fica em 500 (medium); texto corrido em 400. Peso 700 ou mais não é usado em lugar nenhum da marca.

### Logo

<img src="public/brand/wordmark.svg" width="220" alt="Logo junto$">

`junto$`, tudo minúsculo, Figtree semibold (600). Marinho sobre fundo claro;
branco sobre as ondas. (O SVG acima usa a fonte do sistema como alternativa
visual, já que o GitHub não carrega a Figtree ao exibir este README — no app
a fonte é sempre a Figtree.)

### Ícone

<img src="public/icons/icon-192.png" width="96" height="96" alt="Ícone do junto$, só as ondas">

Só as ondas, sem letra. Gerado a partir de `public/brand/ondas.svg` (fonte
única dos ícones do PWA) com `npm run icons`. O PNG é full-bleed — o
arredondamento de canto fica por conta do sistema operacional.

### Ondas

<img src="public/brand/ondas.svg" width="200" height="200" alt="Quatro ondas em camadas, do coral mais forte ao fundo claro">

Assinatura visual do junto$: quatro camadas sobrepostas, do tom mais forte
(Coral 1, em cima) ao mais claro (Coral 4), com o fundo aparecendo por
último, embaixo. É o SVG acima (a mesma fonte usada para gerar o ícone do
app) e também o componente `Ondas`
(`src/shared/components/brand/ondas.tsx`), usado como faixa decorativa no
topo das telas.

### Temas de cor

São 7 temas, com **Coral como padrão**. Cada pessoa escolhe o seu em **Ajustes →
Aparência** (prévia das ondas de cada um; trocar anima as ondas para as cores
novas). A escolha é por pessoa e fica salva na planilha: acompanha a pessoa em
qualquer aparelho, e o tema de um não muda o do outro. Fora das telas das
contas (login, primeiro acesso, convite) vale sempre o Coral.

| Tema             | Onda 1 (topo) | Onda 2    | Onda 3    | Onda 4    | Botão / texto forte | Fundo     |
| ---------------- | ------------- | --------- | --------- | --------- | ------------------- | --------- |
| Coral (padrão)   | `#E5604D`     | `#EE8463` | `#F6B394` | `#FCE3DA` | `#2E3A59`           | `#FBF7F5` |
| Petróleo         | `#0F4C5C`     | `#2A7F8F` | `#7FB3BB` | `#D3E6E8` | `#0F4C5C`           | `#F5F9FA` |
| Verde floresta   | `#2F5D3A`     | `#5E8C5A` | `#9BBE92` | `#DCE8D6` | `#2F5D3A`           | `#F6F9F4` |
| Ameixa           | `#4B2E5C`     | `#8A5A9E` | `#C3A3D1` | `#ECE0F1` | `#4B2E5C`           | `#FAF6FB` |
| Grafite com lima | `#2B2D33`     | `#4A4E58` | `#A9ADB6` | `#E3E4E7` | `#2B2D33`           | `#F7F7F8` |
| Índigo           | `#2B2F7A`     | `#4E55C2` | `#A7ACE6` | `#DFE1F6` | `#2B2F7A`           | `#F6F6FC` |
| Verde-água       | `#2F8E82`     | `#5BAFA3` | `#9FD3CB` | `#CFE8E4` | `#2F8E82`           | `#F4FAF9` |

- As cores de situação **não mudam com o tema**: vencida `#A63446` e paga
  `#3B8C6E` em todos. "Paga" vem sempre com o ✓ e o texto "paga", para não
  depender só da cor (nos temas verdes ela ficaria parecida com a marca).
- No código, as cores são variáveis CSS por tema (`data-tema` na raiz, em
  `src/index.css`; os mesmos valores em `src/shared/config/brand/temas.ts`).
  Telas e componentes só usam os tokens `onda-1` a `onda-4`, `forte`, `fundo`,
  `vencida`, `paga`, `texto-secundario` e `divisoria` — nunca um hex direto.

### Barra de navegação

Fica no pé das telas das contas: branca, com o topo reto de cantos
arredondados e um **recorte curvo no centro**, onde se encaixa o botão **"+"**
redondo na cor da Onda 1 do tema. Resumo e Contas ficam à esquerda; Cartões e
Ajustes à direita (a aba ativa em `forte`, as outras em texto secundário).

Tocar no "+" escurece a tela e sobe uma folha de topo curvo, "O que você quer
lançar?": Conta ou compra, Entrada, Recebimento fixo, Dívida sem data e
Cartão. O "+" gira 45° e vira o "fechar".

### Transições

Toda troca de tela é animada, sempre respeitando o "reduzir movimento" do
sistema (com ele ligado, a tela só troca, sem animação):

- A cena das ondas muda de pose quando a tela nova pede outra (ex.: login →
  topo das contas → Ajustes).
- O conteúdo que sai some em ~0,2 s; o novo entra em sequência, bloco a
  bloco (fade + subida curta, 80 ms entre um bloco e o próximo).
- Telas com a mesma pose (ex.: lista de cartões → fatura) trocam só o
  conteúdo.
- Redirecionamento e navegação que substitui a tela atual (ex.: voltar para a
  lista depois de salvar) não têm a fase de saída: a tela nova entra direto.
- Toda troca volta a página para o topo.

### Tom de voz

Direto e tranquilo. Diz o que acontece, sem alarme, sem exclamação e sem
gracinha — conta vencida é informada com clareza, nunca com susto:

- "Vence em 4 dias"
- "Paga por Yasmin"
- "Marcar como paga"

### O que evitar

- Mascote.
- Fundo creme com título serifado e terracota.
- Tela feita de cartõezinhos iguais.
- Botão com borda preta (botões são sempre preenchidos; primário na cor forte do tema, marinho no Coral).
- Minimalismo seco.
- Vermelho de alarme para atraso (usar `#A63446`, a cor de situação "Vencida").
- Negrito forte (peso 700 ou mais) em qualquer lugar.

### Telas aprovadas (protótipos)

Protótipos estáticos em HTML, já com a animação de cada transição. Não fazem
parte do build do app — abrem direto no navegador (duplo clique no arquivo,
ou arraste para uma aba):

- [`docs/prototipos/login.html`](docs/prototipos/login.html) — tela de
  login.
- [`docs/prototipos/primeiro-acesso.html`](docs/prototipos/primeiro-acesso.html)
  — primeiro acesso, logo depois do login.
- [`docs/prototipos/convite.html`](docs/prototipos/convite.html) — convite
  para dividir as contas.
- [`docs/prototipos/resumo.html`](docs/prototipos/resumo.html) — Resumo do
  mês e a barra de navegação.
- [`docs/prototipos/contas.html`](docs/prototipos/contas.html) — Contas (A
  pagar, Entradas, Dívidas) e o detalhe de uma conta.
- [`docs/prototipos/cartoes.html`](docs/prototipos/cartoes.html) — cartões,
  fatura, ajustar valor e pagar fatura.
- [`docs/prototipos/cadastro.html`](docs/prototipos/cadastro.html) — o menu
  do "+", nova conta e novo cartão.
- [`docs/prototipos/dividas.html`](docs/prototipos/dividas.html) — aba
  Dívidas, dívida por dentro e abater.
- [`docs/prototipos/empresa.html`](docs/prototipos/empresa.html) — empresa,
  notas e impostos, e a entrada com nota.
- [`docs/prototipos/ajustes.html`](docs/prototipos/ajustes.html) — abertura
  dos Ajustes.

## Regras das contas

As regras completas estão na spec
(`docs/superpowers/specs/2026-12-11-contas-design.md`) e em
[`docs/referencia/comandos.md`](docs/referencia/comandos.md). Estas foram
revistas durante a implementação das telas:

- **Compra numa fatura já paga é recusada**, a não ser que caiba no "Outros
  (não lançado)" do ajuste daquela fatura (aí o "Outros" diminui e o total
  continua o mesmo). Fora isso o app pede para desmarcar o pagamento da
  fatura primeiro. Vale também para editar, apagar ou mover uma compra, mudar
  os dias do cartão, ajustar a fatura ou pagar algo com cartão numa fatura
  paga — aceitar deixaria o total da fatura diferente do que foi pago.
- **Ordem da devolução**: o que a pessoa devolve abate primeiro as parcelas
  atrasadas, depois as do mês, depois as futuras e por último a parte sem
  data.
- **Notas**: toda entrada ligada a uma empresa conta como nota fiscal, com ou
  sem número da nota.
- **Dívidas entre o casal** ("Lucas deve pra Yasmin") aparecem dentro de
  "Devem pra vocês", mas **não entram no total** do topo da aba Dívidas nem no
  Resumo da visão Casal (o casal não deve a si mesmo). Na visão de cada um,
  elas contam.
- **Fatura mostrada na lista de cartões**: a vencida e não paga mais antiga;
  sem nenhuma, a próxima a vencer.

## Desenvolvimento

```bash
npm ci
npm run dev
```

Outros comandos úteis: `npm run lint`, `npm run format:check`, `npm run typecheck`,
`npm test`, `npm run build`.

O seletor de planilha do Google (Picker) **não funciona em `localhost`**: para
testar abrir uma planilha compartilhada (o caminho da pessoa convidada), use o
endereço publicado.

As regras do projeto (estrutura das telas, testes, tokens de cor, commits)
estão em [`CLAUDE.md`](CLAUDE.md).

## Como publicar uma versão

Commit na `main` (e pull request) só **verifica**: lint, formatação, tipos,
testes, build e os scanners de segurança. O site no GitHub Pages só muda quando
uma **release é publicada**:

```bash
gh release create v0.2.0 --target main --generate-notes
```

(ou pelo GitHub: _Releases → Draft a new release_, tag nova a partir da `main`).

- A tag vira a versão do app: `v0.2.0` aparece como **Versão 0.2.0** em Ajustes.
  Sem release (rodando local), vale a versão do `package.json`.
- O deploy roda as mesmas verificações antes de publicar; se alguma falhar, nada
  é publicado.
- Tags seguem `vMAIOR.MENOR.CORREÇÃO`: correção sobe o último número, tela ou
  funcionalidade nova sobe o do meio.
- O ambiente `github-pages` do repositório aceita deploy de tags `v*` (regra de
  proteção do ambiente); sem ela o GitHub recusa o deploy da release.

## Como o app grava

Cada ação de escrita das contas (pagar, salvar uma conta, apagar um cartão...)
passa por um **comando**: uma função pura do domínio que recebe os dados
atuais e devolve o que gravar, ou recusa com uma mensagem pronta pra tela. A
tela chama a ação em `useContas().acoes`; o provider aplica a mudança na hora
(otimista), grava tudo numa única chamada atômica na planilha e, se falhar,
relê a planilha pra não ficar com dados desencontrados. Exclusões podem ser
desfeitas em até 10 segundos.

- Referência de cada comando: [`docs/referencia/comandos.md`](docs/referencia/comandos.md).
- Referência dos componentes de tela: [`docs/referencia/componentes.md`](docs/referencia/componentes.md).

## Configuração do Google Cloud

O Junto$ não tem backend próprio: ele fala direto com a API do Google Drive e
do Google Sheets usando o login do próprio usuário. Para isso existe um
projeto no Google Cloud que guarda as credenciais públicas do app (não é
dinheiro nem dado sensível — é só identificação do aplicativo perante o
Google). Esse passo a passo só precisa ser feito uma vez, manualmente, pelo
responsável pelo projeto.

1. **Criar o projeto no Google Cloud**
   - Acesse https://console.cloud.google.com/ e crie um novo projeto (ex.:
     "Junto$").
   - **Não ative faturamento.** Todas as APIs usadas aqui têm uso gratuito
     suficiente para este app; nenhum passo deste guia pede cartão de
     crédito.

2. **Ativar as APIs necessárias**
   Em "APIs e serviços" → "Biblioteca", ative estas três APIs:
   - Google Drive API
   - Google Sheets API
   - Google Picker API

3. **Configurar o Google Auth Platform**
   O console do Google reorganizou a configuração de OAuth sob um item de
   menu próprio — em "APIs e serviços" → **"Google Auth Platform"**
   ("Plataforma de autenticação do Google", dependendo do idioma do
   console) — dividido em abas:

   - Aba **Branding**: preencha o nome do app (`Junto$`) e o e-mail de
     suporte.
   - Aba **Público-alvo / Audience**: tipo de usuário **Externo**. Depois
     de preencher os dados obrigatórios das outras abas, volte aqui e
     clique em **"Publicar app" / "Publish app"** para colocar o app em
     Produção (não deixe em "Teste"), para que qualquer usuário do Google
     consiga fazer login sem estar numa lista de testadores.
   - Aba **Acesso a dados / Data Access**: adicione somente este escopo:
     - `https://www.googleapis.com/auth/drive.file`

     O app pede só esse escopo no login (sem `openid`, `email` e `profile`;
     o nome, o e-mail e a foto da conta vêm da própria API do Drive). Com um
     escopo só, a tela de consentimento do Google mostra a permissão do Drive
     sem caixinha para desmarcar. Se `openid`, `email` ou `profile` já
     estiverem cadastrados aqui de antes, pode removê-los.

     Não adicione o escopo `spreadsheets` nem o escopo `drive` (completo) —
     o Junto$ só precisa acessar os próprios arquivos que ele cria no Drive
     do usuário.

     `drive.file` é um escopo **não sensível** (não é "sensitive" nem
     "restricted" na classificação do Google), então publicar o app em
     Produção com ele não exige passar pelo processo de verificação do
     Google.

   - Aba **Clientes / Clients**: crie o cliente OAuth aqui — "Criar
     cliente" / "Create client":
     - Tipo de aplicativo: **Aplicativo da Web**.
     - Origens JavaScript autorizadas:
       - `https://v1skaino.github.io`
       - `http://localhost:5173`
     - URIs de redirecionamento autorizados:
       - `https://v1skaino.github.io/juntos/` — **obrigatória**, exatamente
         assim (com `https`, sem `www` e com a barra no fim). Quando o
         navegador bloqueia o popup do Google (é o que acontece no app
         instalado no iPhone), o Junto$ sai para a página de login do Google
         e volta para esse endereço com o acesso. Sem ela cadastrada, o
         Google mostra o erro `redirect_uri_mismatch` e o login não termina.
         A origem `https://v1skaino.github.io` continua precisando estar nas
         origens JavaScript autorizadas acima (o popup usa a origem).
       - `http://localhost:5173/juntos/` (opcional: só para testar o login
         por redirecionamento em `npm run dev`)
     - Anote o **ID do cliente** gerado (termina em
       `.apps.googleusercontent.com`).

4. **Criar a chave de API**
   Em "APIs e serviços" → "Credenciais" → "Criar credenciais" → "Chave de
   API":
   - Restrinja a chave às três APIs ativadas no passo 2 (Drive, Sheets e
     Picker).
   - Restrinja por referenciador HTTP (HTTP referrers) a:
     - `https://v1skaino.github.io/*`
     - `http://localhost:5173/*`
   - Anote a **chave de API** gerada.

5. **Anotar o número do projeto**
   Na tela inicial do projeto no Google Cloud ("Painel"), anote o **número do
   projeto** (um número, não o nome nem o ID em texto do projeto).

### Variáveis de ambiente

Os três valores anotados acima são **públicos** (não são segredos: o ID do
cliente e a chave de API aparecem no código do app que roda no navegador de
qualquer pessoa, e a chave de API já vem restrita por domínio no passo 4) e
ficam versionados nestes arquivos:

- `.env.development` — usado em `npm run dev`.
- `.env.production` — usado em `npm run build` (o que vai para
  https://v1skaino.github.io/juntos/).
- `.env.test` — valores falsos, usados só pelos testes automatizados.

Variáveis:

| Variável                | Valor                         |
| ----------------------- | ----------------------------- |
| `VITE_GOOGLE_CLIENT_ID` | ID do cliente OAuth (passo 3) |
| `VITE_GOOGLE_API_KEY`   | Chave de API (passo 4)        |
| `VITE_GOOGLE_APP_ID`    | Número do projeto (passo 5)   |

A leitura dessas variáveis é feita só por
`src/shared/config/environment/environment.ts`.
