# Junto$

Aplicativo para dividir contas em grupo, usando o Google Sheets do próprio
usuário como banco de dados (via login do Google e a conta dele no Drive).

- App: https://v1skaino.github.io/juntos/
- Stack: Vite + React + TypeScript, Tailwind, shadcn/ui.
- Node: versão fixada em `.nvmrc` (Node 22).

## Desenvolvimento

```bash
npm ci
npm run dev
```

Outros comandos úteis: `npm run lint`, `npm run format:check`, `npm run typecheck`,
`npm test`, `npm run build`.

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

3. **Configurar a tela de consentimento OAuth**
   Em "APIs e serviços" → "Tela de consentimento OAuth":
   - Tipo de usuário: **Externo**.
   - Nome do app: `Junto$`.
   - Escopos: adicione somente
     - `https://www.googleapis.com/auth/drive.file`
     - `openid`
     - `email`
     - `profile`
       Não adicione o escopo `spreadsheets` nem o escopo `drive` (completo) —
       o Junto$ só precisa acessar os próprios arquivos que ele cria no Drive
       do usuário.
   - Depois de preencher os dados obrigatórios, **publique o app em
     Produção** (não deixe em "Teste"), para que qualquer usuário do Google
     consiga fazer login sem estar numa lista de testadores.

4. **Criar o cliente OAuth**
   Em "APIs e serviços" → "Credenciais" → "Criar credenciais" → "ID do
   cliente OAuth":
   - Tipo de aplicativo: **Aplicativo da Web**.
   - Origens JavaScript autorizadas:
     - `https://v1skaino.github.io`
     - `http://localhost:5173`
   - URIs de redirecionamento autorizados:
     - `https://v1skaino.github.io/juntos/`
     - `https://v1skaino.github.io/juntos/spike/` (usada pelo spike de
       viabilidade do projeto, que testa o login no Safari do iPhone — plano
       B caso o fluxo padrão não funcione lá)
   - Anote o **ID do cliente** gerado (termina em
     `.apps.googleusercontent.com`).

5. **Criar a chave de API**
   Em "APIs e serviços" → "Credenciais" → "Criar credenciais" → "Chave de
   API":
   - Restrinja a chave às três APIs ativadas no passo 2 (Drive, Sheets e
     Picker).
   - Restrinja por referenciador HTTP (HTTP referrers) a:
     - `https://v1skaino.github.io/*`
     - `http://localhost:5173/*`
   - Anote a **chave de API** gerada.

6. **Anotar o número do projeto**
   Na tela inicial do projeto no Google Cloud ("Painel"), anote o **número do
   projeto** (um número, não o nome nem o ID em texto do projeto).

### Variáveis de ambiente

Os três valores anotados acima são **públicos** (não são segredos: o ID do
cliente e a chave de API aparecem no código do app que roda no navegador de
qualquer pessoa, e a chave de API já vem restrita por domínio no passo 5) e
ficam versionados nestes arquivos:

- `.env.development` — usado em `npm run dev`.
- `.env.production` — usado em `npm run build` (o que vai para
  https://v1skaino.github.io/juntos/).
- `.env.test` — valores falsos, usados só pelos testes automatizados.

Variáveis:

| Variável                | Valor                         |
| ----------------------- | ----------------------------- |
| `VITE_GOOGLE_CLIENT_ID` | ID do cliente OAuth (passo 4) |
| `VITE_GOOGLE_API_KEY`   | Chave de API (passo 5)        |
| `VITE_GOOGLE_APP_ID`    | Número do projeto (passo 6)   |

A leitura dessas variáveis é feita só por
`src/shared/config/environment/environment.ts`.
