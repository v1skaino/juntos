# Junto$

Aplicativo para dividir contas em grupo, usando o Google Sheets do próprio
usuário como banco de dados (via login do Google e a conta dele no Drive).

- App: https://v1skaino.github.io/juntos/
- Stack: Vite + React + TypeScript, Tailwind, shadcn/ui.
- Node: versão fixada em `.nvmrc` (Node 22).

## Manual de marca

Identidade visual do junto$: paleta, tipografia, logo, ícone, ondas, cores de
situação e tom de voz. Vale para toda a base do app.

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
- Botão com borda preta (botões são sempre preenchidos; primário em marinho).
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

## Desenvolvimento

```bash
npm ci
npm run dev
```

Outros comandos úteis: `npm run lint`, `npm run format:check`, `npm run typecheck`,
`npm test`, `npm run build`.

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
       - `https://v1skaino.github.io/juntos/spike/` (usada pelo spike de
         viabilidade do projeto, que testa o login no Safari do iPhone —
         plano B caso o fluxo padrão não funcione lá)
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
