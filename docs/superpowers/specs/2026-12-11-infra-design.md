# Infra do Junto$ — design

Data: 2026-12-11
Escopo: só a infraestrutura. As funcionalidades (contas, baixa, juros, parcelamentos) ficam
para um design separado.

## Intenção

App web simples para controlar contas a pagar, com **custo zero para o dono do projeto**.
Nasceu para o casal (Lucas e esposa), mas qualquer pessoa com conta Google pode usar: cada
usuário tem a própria planilha no próprio Drive, e pode convidar outra pessoa (o cônjuge)
para dividir a mesma planilha. Como os dados ficam no Drive de cada usuário, amigos podem
usar sem gerar custo para o dono.

Esta etapa entrega a base: app no ar, login, criação/descoberta da planilha do usuário,
convite para dividir a planilha, e uma prova de leitura/escrita — tudo responsivo.

## Metas

- Site estático (Vite + React + TypeScript) publicado no GitHub Pages
- Login com conta Google feito no navegador, usando a permissão do próprio usuário
- No primeiro acesso, o usuário escolhe entre **criar a própria planilha** ou **abrir uma
  planilha que foi compartilhada com ele**
- O app reencontra a planilha do usuário em qualquer dispositivo, sem criar duplicada
- O dono da planilha consegue **convidar outra pessoa por e-mail** pelo próprio app; a
  convidada abre a planilha no app uma vez e daí em diante o app a reconhece
- Prova de ponta a ponta, já publicada: usuário loga, grava uma linha de teste na planilha
  ativa e lê de volta; a pessoa convidada vê a mesma linha
- **Totalmente responsivo:** toda tela funciona bem do celular (a partir de 360 px de
  largura) ao desktop, pensada primeiro para o celular
- **PWA:** o app pode ser instalado na tela inicial (Android e iPhone) e abre em tela cheia,
  como app nativo; o login funciona também no app instalado

## Fora do escopo (agora)

- Modelo de dados das contas, baixa, cálculo de juros, parcelamentos
- Telas do produto além do necessário para login, escolha/criação de planilha, convite e
  o teste de leitura/escrita
- Uso offline: sem internet o app abre, mas avisa que precisa de conexão; nada de fila de
  alterações offline
- Notificação push (ex.: aviso de conta vencendo)
- Remover acesso de convidado pelo app (dá para fazer pelo próprio Drive)

## Anti-metas

- Qualquer serviço que possa gerar cobrança para o dono (nada que peça cartão de crédito)
- Qualquer segredo no código ou no repositório (o repositório é público)
- Servidor ou backend próprio
- O app enxergar arquivos do Drive do usuário que não sejam as planilhas dele próprio
- Tela que só funcione bem no desktop

## Abordagens consideradas

### Onde guardar os dados

| Abordagem | Prós | Contras |
|---|---|---|
| Supabase (banco + login) | Login pronto, Postgres, já conhecido | Projeto grátis pausa após 7 dias sem uso; dados de amigos ficariam na conta do dono |
| Neon/Turso + Auth.js | Não pausa, banco de verdade | Mais um serviço; cresce com o uso dos amigos |
| SQLite na Vercel | — | Inviável: disco descartável, os dados somem |
| SQLite no Google Drive | Dados no Drive | Lento e um usuário sobrescreve o outro |
| **Google Sheets (escolhida)** | Grátis; dados no Drive de cada usuário; planilha legível à mão | Não é banco: filtros e cálculos no código; mudança de estrutura precisa migrar a planilha de cada usuário |

### Como o app acessa a planilha

| Abordagem | Prós | Contras |
|---|---|---|
| Next.js na Vercel + service account | Login dura semanas | Chave secreta que, se vazar, dá acesso sem login; uma planilha só |
| Estático + escopo `spreadsheets` + lista de e-mails de teste | Simples para 2 pessoas | Escopo sensível: aviso de "app não verificado", máximo 100 usuários de teste, acesso a todas as planilhas do usuário |
| **Estático + escopo `drive.file` (escolhida)** | Escopo não sensível: sem aviso de não verificado, sem lista de usuários; app só vê os arquivos que ele criou ou que o usuário abriu nele | Convidado precisa abrir a planilha uma vez pelo seletor do Google |

### Onde hospedar

| Abordagem | Prós | Contras |
|---|---|---|
| Vercel/Cloudflare com repositório privado | Código privado, grátis | — (descartado por escolha do Lucas) |
| GitHub Pages com repositório privado | Tudo no GitHub | Exige GitHub Pro (pago) |
| **GitHub Pages com repositório público (escolhida)** | Grátis, deploy por Actions | Código visível (sem impacto: não há segredo) |

## Decisões

- **Nome:** o app se chama **Junto$** (tela de login, título, manifest do PWA, nome da
  planilha criada). O repositório é `v1skaino/juntos` (o GitHub não aceita `$` em nome de
  repositório), publicado em `https://v1skaino.github.io/juntos/`.
- **Front:** Vite + React + TypeScript, gerando arquivos estáticos. `base` do Vite igual a
  `/juntos/`.
- **Hospedagem:** GitHub Pages a partir de repositório **público na conta `v1skaino`**
  (Pages em repositório privado exige GitHub Pro, pago), com deploy automático por GitHub
  Actions a cada push na branch principal.
- **Login:** Google Identity Services (token client) no navegador. Escopos:
  `https://www.googleapis.com/auth/drive.file` mais `openid email profile`. O token client
  não devolve ID token: nome/e-mail de quem está logado vêm do endpoint `userinfo`.
- **Sessão:** o navegador só deixa pedir token a partir de um toque do usuário, e o token
  dura 1h; sem backend não há login que dure semanas. Decisão do Lucas: aceitar o toque.
  O app abre numa **tela de login própria** (identidade do app + botão "Entrar com
  Google"). O token fica guardado no aparelho até vencer, então reabrir o app dentro da
  mesma hora não pede toque. Ao vencer com o app aberto, aparece um aviso "Reconectar".
- **Telas:** toda tela passa por protótipo antes de ser implementada, usando o visual
  companion do brainstorming (mockups no navegador para o Lucas reagir).
- **Arquitetura de base:** ver a seção "Arquitetura de base" abaixo.
- **Consentimento parcial:** o Google mostra os escopos como caixinhas separadas e o
  usuário pode desmarcar o `drive.file`. O app confere com `hasGrantedAllScopes` e, se
  faltar, mostra uma tela explicando e pedindo de novo. *(decisão do Claudio)*
- **Tela de consentimento OAuth** em modo **Teste**, com só os dois e-mails do casal como
  usuários de teste. Decisão do Lucas (2026-12-11): o acesso fica fechado para os dois.
  Abrir para outras pessoas no futuro exige uma página de política de privacidade e
  publicar em Produção (os escopos são todos não confidenciais, então sem verificação).
- **Criação da planilha:** o app cria a planilha no Drive do usuário pela API, já com as
  abas necessárias, e marca o arquivo com uma propriedade própria do app (Drive
  `appProperties`, ex.: `app=junto`, `schemaVersion=1`).
- **Descoberta:** ao logar, o app lista pela Drive API os arquivos que ele enxerga com essa
  marca. Nenhuma → tela de "criar minha planilha / abrir planilha compartilhada comigo".
  Uma → abre direto. Mais de uma → o usuário escolhe; a escolha fica lembrada no
  `localStorage` como conveniência (se sumir, o app pergunta de novo).
- **Planilha sem a marca do app:** se no Picker a pessoa escolher uma planilha que não foi
  criada pelo app (sem `app=junto`), o app recusa e explica. Não adota planilhas
  existentes. *(decisão do Claudio)*
- **Quem pode convidar:** qualquer editor da planilha, não só o dono (é o comportamento
  padrão do Drive e o casal fica em pé de igualdade). *(decisão do Claudio)*
- **Convite:** quem tem a planilha digita o e-mail da pessoa no app; o app cria uma permissão de
  editor no arquivo pela Drive API (o Google manda o e-mail de aviso). A convidada, ao
  entrar no app, escolhe "abrir planilha compartilhada comigo", que abre o **Google
  Picker**; ao selecionar a planilha, o app ganha acesso a ela e daí em diante a
  reconhece pela descoberta normal.
- **Controle de acesso:** feito pelo próprio Google. Cada usuário só acessa as planilhas
  que criou ou que foram compartilhadas com ele e abertas no app. O app nunca vê o resto
  do Drive.
- **Versão da estrutura:** cada planilha guarda `schemaVersion`. Quando a estrutura mudar
  em etapas futuras, o app atualiza a planilha ao abri-la. Nesta etapa só existe a
  versão 1.
- **Responsividade:** layout pensado primeiro para o celular, funcionando de 360 px ao
  desktop, sem rolagem horizontal; alvos de toque com no mínimo 44 px.
- **PWA:** manifest (nome, ícones, cores, `display: standalone`) com `start_url` e `scope`
  apontando para `/juntos/`, e service worker que guarda só os arquivos do app
  (HTML/JS/CSS/ícones) para abrir rápido. Dados da planilha nunca vão para o cache: o
  service worker não intercepta nem guarda nada de `googleapis.com` nem de
  `accounts.google.com`. Quando houver versão nova, o app mostra um aviso "Nova versão —
  toque para atualizar" (no iPhone o app instalado costuma voltar da memória em vez de
  recarregar, então atualizar sozinho na próxima abertura não é confiável).
  *(decisão do Claudio)*
- **Risco conhecido — login no app instalado no iPhone:** o login do Google por popup
  costuma falhar em PWA instalado no iOS. Isso deve ser testado logo no começo. A
  alternativa sem backend é o fluxo OAuth implícito "cru" por redirect
  (`response_type=token` direto em `accounts.google.com`, sem a biblioteca GIS, que só faz
  redirect no fluxo com código e segredo). Ele exige cadastrar uma *redirect URI*
  autorizada no cliente OAuth, recarrega a página a cada login e também pode falhar no app
  instalado no iPhone (o iOS abre o Google numa folha do Safari e a volta ao app não é
  garantida). Decisão do Lucas (o casal usa iPhone): se os dois falharem, **não bloqueia a etapa**. No
  iPhone o app é usado pelo Safari (com atalho na tela inicial abrindo no Safari), e o app
  instalado em tela cheia fica garantido só no Android.
- **Configuração pública (não secreta)**, em variáveis do Vite (`VITE_*`), podendo ficar no
  repositório: ID do cliente OAuth, chave de API do Picker (restrita por referrer a
  `https://v1skaino.github.io/*` e `localhost`) e número do projeto Google Cloud (exigido
  pelo Picker para liberar o arquivo ao app).
- **Google Cloud:** um projeto com Sheets API, Drive API e Picker API ativadas; um cliente
  OAuth do tipo "Web" com origem autorizada `https://v1skaino.github.io` (e
  `http://localhost:5173` para desenvolvimento); uma chave de API restrita. Sem cartão de
  crédito.

## Arquitetura de base

Copia a estrutura e as convenções de um projeto React/Vite que o Lucas já mantém, trocando
o backend (lá Supabase/edge functions) pelas APIs do Google. Nada de nome, marca ou código
de negócio do projeto de origem entra aqui. As regras abaixo vão para o `CLAUDE.md` deste
repositório.

**Stack:** React 19 + TypeScript + Vite, Node 22 (`.nvmrc`). **Tailwind CSS v4** para
todo o estilo. Componentes com **shadcn/ui** (código dos componentes copiado para o
projeto, sobre Radix + Tailwind) e ícones **lucide-react**. Sem PrimeReact/PrimeFlex. react-router-dom 7. React Context para estado
global (sem Redux/Zustand, sem react-query). react-hook-form + zod para formulários.
Vitest + jsdom + Testing Library (cobertura v8). ESLint (flat config) + Prettier (com
ordenação de classes do Tailwind). husky + lint-staged + commitlint (Conventional Commits). Textos da interface em pt-BR direto no código (sem i18n).

**Pastas:**
```
src/
  main.tsx              bootstrap (importa o index.css)
  _app.tsx              ErrorBoundary > ThemeProvider > SessionProvider > Outlet
  index.css             ÚNICO arquivo CSS (@import "tailwindcss", @theme, variáveis de tema)
  app/
    common/<rota>/      rotas públicas (login)
    protected/<rota>/   rotas autenticadas (escolher/criar planilha, convite, teste)
      page.tsx          export nomeado <Rota>Page — só renderiza
      hook.tsx          export nomeado use<Rota>Page — toda a lógica
      schema.ts         schemas zod + tipos (só se a rota tiver formulário)
      components/       componentes usados só por essa rota
  shared/
    router/             outlet.tsx (gate), common-routes.tsx, protected-routes.tsx
    components/         reutilizáveis, uma pasta kebab-case por componente
    components/ui/      componentes do shadcn/ui (gerados pela CLI, editáveis)
    hooks/              use-session.ts, use-is-mobile.ts, ...
    contexts/           session/, theme/
    service/            instance.ts (wrapper das APIs Google) + <domínio>/service.ts
    config/             environment/ (único leitor de import.meta.env), google/
    utils/  types/  assets/
  test/                 espelha src/ + setup.ts + helpers/
```

**Regras de camada:** `hook.tsx` de uma rota só é importado pelo `page.tsx` da mesma
pasta; `schema.ts` só pelo `hook.tsx` da mesma pasta. `shared/` não guarda nada usado por
uma página só. `shared/components` não importa de `src/app`. `shared/service` não tem
JSX nem estado React. Hooks só obtêm dados via services.

**Padrões:**
- **Wrapper de API** (`shared/service/instance.ts`): uma função que chama
  `sheets.googleapis.com` / `www.googleapis.com/drive/v3` com `fetch` e o token do
  usuário, recebe uma mensagem de fallback por chamada e normaliza todo erro numa classe
  `GoogleApiError` (`message`, `code`, `statusCode`, `details`). Em 401, marca a sessão
  como expirada (aviso "Reconectar") em vez de tentar renovar sozinho. Services são objetos
  de métodos async (`spreadsheetService.create()`, `driveService.findAppFiles()`, ...).
- **Sessão:** `SessionProvider` com enum `SessionStatus` e `useSession` que lança erro fora
  do provider. Proteção de rota trocando o conjunto inteiro de rotas: carregando →
  loader; sem login → rotas `common`; logado → rotas `protected`. Dentro das protegidas,
  grupos condicionais com `<Navigate>` forçam o fluxo "sem planilha → escolher/criar".
- **Configuração:** `shared/config/environment/environment.ts` é o único lugar que lê
  `import.meta.env`, valida e lança erro se faltar variável. Arquivos `.env.development` e
  `.env.production` versionados (só valores públicos); sobrescritas em `.env.*.local`.
- **Erros:** todo handler de ação tem `try/catch`, guarda a mensagem num estado local e
  mostra perto da ação; limpa antes de tentar de novo; nunca `catch` vazio. Sem toasts.
  `ErrorBoundary` no topo.
- **Estilo:** sem arquivos CSS além do `index.css` (nada de .scss/modules). Tudo com
  classes do Tailwind, mobile-first (classe sem prefixo = celular; `md:`/`lg:` para telas
  maiores). `style={{}}` só para valor dinâmico que o Tailwind não cobre. Cores e tema
  como variáveis CSS no `@theme` do `index.css`; classes condicionais com `cn()`
  (`clsx` + `tailwind-merge`).
- **Nomes:** componentes em PascalCase, arquivos em kebab-case, só exports nomeados
  (exceto outlets e `_app`), `<Componente>Props` no mesmo arquivo, pastas de rota em
  pt-BR kebab-case. Lógica pura extraída em módulos pequenos (`resolve-*.ts`,
  `build-*.ts`, `is-*.ts`) para ser testada.
- **Testes:** toda feature ou correção com teste unitário, em `src/test/` espelhando
  `src/` (nunca ao lado do arquivo), nomeados pelo comportamento.

**Diferenças em relação à origem** *(decisões do Claudio)*:
- **Rotas no GitHub Pages:** o Pages não tem regra de "qualquer caminho → index.html".
  O build copia `index.html` para `404.html`, e o `BrowserRouter` usa `basename` igual
  ao `base` do Vite.
- **CI** (GitHub Actions, ações fixadas por SHA, tudo gratuito em repositório público):
  em PR e push na `main` rodam lint, Prettier, checagem de tipos, testes unitários com
  cobertura e build; commitlint valida as mensagens do PR; SAST com CodeQL, Semgrep,
  Gitleaks (segredo commitado por engano) e `npm audit`. O deploy no Pages só acontece em
  push na `main` com tudo verde, e a `main` exige esses checks. Pedido do Lucas: Prettier
  entra (a origem não usava).
- **Fica de fora da origem:** PrimeReact/PrimeFlex/PrimeIcons (decisão do Lucas: Tailwind
  no lugar), Supabase, Firebase, sistema de marca/whitelabel, entradas públicas por token,
  mapas, PDFs.
- **Novo em relação à origem:** PWA (`vite-plugin-pwa`) e a camada de login Google.

## Primeira tarefa do plano: teste de viabilidade com duas contas

Antes de construir em cima, provar com duas contas Google reais que: (1) a conta B, depois
de escolher no Picker a planilha criada pela conta A, encontra o arquivo pela busca de
`appProperties` (`app=junto`) e consegue ler/escrever pela Sheets API; (2) isso vale em
outro dispositivo da conta B; (3) o login funciona no PWA instalado no iPhone. Se (1) falhar,
a descoberta muda para lembrar o ID do arquivo, e o design é revisto antes de seguir.
Também testar (4) a conta B abrindo a planilha compartilhada pelo Google Picker **no
celular**, no navegador e no app instalado — o Picker é pensado para desktop e costuma
funcionar mal no celular.

## Decisões deixadas para quem construir

- Chamar as APIs do Google por `fetch` direto ou por biblioteca leve
- Ferramenta para gerar manifest e service worker (ex.: `vite-plugin-pwa`) e os ícones
- Nome da aba de teste (a planilha criada se chama `Junto$`)
- Passo a passo manual de configuração no Google Cloud (vira um README)
