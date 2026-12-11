# Telas aprovadas (login, primeiro acesso, convite, ajustes) — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o visual provisório das telas de entrada pelo visual e pelas animações dos protótipos aprovados, com as ondas como um cenário único que muda de forma entre as telas.

**Architecture:** Um componente de cena (`CenaOndas`) fica fixo atrás de todas as rotas, montado no `_app.tsx` fora do gate de sessão, e recebe a "pose" da tela atual (`login`, `acesso`, `topo`, `ajustes`). Cada pose define o deslocamento vertical de cada camada; a troca de pose anima as camadas com transição CSS, enquanto cada camada desliza na horizontal sem parar ("respira"). As páginas declaram a pose por um hook e animam só o próprio conteúdo.

**Tech Stack:** React 19, react-router 7, Tailwind v4 (tokens da marca já no `src/index.css`), `BRAND_COLORS` (`@/shared/config/brand/colors`), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-11-identidade-visual-design.md` (seção "Telas aprovadas") e os protótipos em `docs/prototipos/` (`login.html`, `primeiro-acesso.html`, `convite.html`, `ajustes.html`). Os protótipos são a referência visual e de tempos: copie medidas, textos, cores e tempos deles.

## Global Constraints

- Paleta e tokens da marca já existentes; nada de cor fora deles (exceção: `#F3EEEB` já mapeado em `--secondary`).
- Fonte Figtree; **nenhum peso acima de 600**; texto de botão em 500.
- Botões preenchidos, nunca com borda preta; botão principal marinho, secundário branco.
- Todas as animações respeitam `prefers-reduced-motion: reduce` (sem movimento, estado final direto).
- Só `src/index.css` como arquivo CSS; keyframes e transições das ondas vivem lá (`@keyframes ondas-deriva`, `ondas-deriva-inversa`) ou como classes Tailwind arbitrárias.
- Mobile-first, 360 px sem rolagem horizontal, alvos de toque `min-h-11`.
- Textos pt-BR exatamente como nos protótipos.
- Regras do projeto valem (exports nomeados, `page.tsx`/`hook.tsx`, testes em `src/test/`, Conventional Commits com `Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>`, nenhuma referência a outro projeto).

## Review Focus

1. **Reduzir movimento ligado** → nenhuma transição/animação, telas no estado final. Teste na Task 1.
2. **Troca de rota durante uma transição** (tocar rápido em outra aba) → a cena vai para a pose nova sem travar nem piscar. Teste na Task 1 (trocar pose duas vezes seguidas).
3. **Tela larga (desktop)** → ondas cobrem a largura toda e o conteúdo fica centralizado com largura máxima, sem esticar texto. Conferência visual nas Tasks 2–5.
4. **Login falha** (popup fechado / Drive desmarcado) → a cena não sai da pose `login` e a mensagem aparece abaixo do botão. Teste na Task 2.
5. **Lista de acesso indisponível** (Drive nega listar permissões) → Ajustes mostram só "Você" e não quebram. Teste na Task 5.

---

### Task 1: Cena das ondas (componente, poses e hook)

**Files:**
- Create: `src/shared/components/cena-ondas/cena-ondas.tsx`, `src/shared/components/cena-ondas/poses.ts`, `src/shared/contexts/cena/context.ts`, `src/shared/contexts/cena/cena-provider.tsx`, `src/shared/hooks/use-cena.ts`, `src/shared/hooks/use-reduced-motion.ts`
- Modify: `src/_app.tsx` (envolver tudo em `CenaProvider` e renderizar `CenaOndas` fixo atrás do `Outlet`, fora do gate), `src/index.css` (keyframes)
- Test: `src/test/shared/components/cena-ondas/cena-ondas.test.tsx`, `src/test/shared/components/cena-ondas/poses.test.ts`

**Interfaces:**
- Produces:
  - `type Pose = 'login' | 'acesso' | 'topo' | 'ajustes'`
  - `POSES: Record<Pose, [number, number, number, number]>` — deslocamento Y (px, no sistema 340×740 do protótipo) das camadas Coral 2, Coral 3, Coral 4, Fundo: `login [0,0,0,0]`, `acesso [-50,-90,-130,-170]`, `topo [-195,-280,-360,-420]`, `ajustes [-160,-245,-312,-355]`.
  - `CenaOndas()` — SVG absoluto `inset-0`, `aria-hidden`, fundo Coral 1, 4 camadas com o desenho periódico do protótipo (período 340, linhas-base 300/420/530/620, amplitudes 26/22/18/14, preenchimento até y=1500); cada camada com `translateY` da pose atual, `transition: transform 1s cubic-bezier(.65,0,.25,1)` e atraso escalonado (sobe: mais clara primeiro; desce: mais escura primeiro, 60–80 ms); deriva horizontal infinita 16/20/22/24 s alternando sentido.
  - `useCena(pose: Pose): void` — a página declara a pose ao montar.
  - `useReducedMotion(): boolean` (matchMedia, reage a mudança).
  - Abertura do login: quando a primeira pose é `login`, as camadas começam 460 px abaixo e sobem com atraso 0,05/0,2/0,35/0,5 s (`sobe` 1,1 s `cubic-bezier(.2,.8,.2,1)`).

- [ ] **Step 1: Testes** — `poses têm os deslocamentos do protótipo` (valores exatos acima); `cena aplica a pose declarada pela página` (renderiza provider + componente com `useCena('topo')` e confere o `transform` de cada camada); `trocar de pose duas vezes seguidas termina na última`; `com reduzir movimento não há transição nem deriva` (mock de matchMedia → elementos sem `transition`/`animation`); `cena é decorativa` (`aria-hidden="true"`).
- [ ] **Step 2: Rodar** `npx vitest run --dir src` → FAIL. **Step 3: Implementar.** **Step 4: Rodar** → PASS.
- [ ] **Step 5: Conferir no navegador** (`npm run dev`, 360 e 1280 px) a deriva e uma troca de pose; anexar print ao relatório.
- [ ] **Step 6: Commit** — `feat: cena das ondas com poses animadas`.

### Task 2: Login

**Files:** Modify `src/app/common/login/page.tsx` (o hook atual fica). Test: `src/test/app/common/login/page.test.tsx`.
**Interfaces:** Consumes `useCena`, `useReducedMotion`, `Logo` (`@/shared/components/brand/logo`).

- [ ] **Step 1: Testes** — `login declara a pose login`; `mostra junto$, a frase, o botão e a linha do Drive` (textos exatos do protótipo); `erro aparece abaixo do botão e a pose continua login`; `enquanto entra, o botão some e aparece o indicador de carregamento` (estado `isSigningIn` do hook — se não existir, adicionar ao `useLoginPage` com teste).
- [ ] **Step 2–4:** RED, implementar conforme `docs/prototipos/login.html` (logo e frase aparecem aos ~1 s, botão ~1,25 s), GREEN.
- [ ] **Step 5: Commit** — `feat: tela de login com as ondas`.

### Task 3: Primeiro acesso (tela da planilha)

**Files:** Modify `src/app/protected/planilha/page.tsx` e `hook.tsx`. Test: os testes existentes da planilha + novos.
**Interfaces:** Consumes `useCena('acesso')`; hook existente (`create`, abrir compartilhada, `candidates`, `error`, `refresh`).

- [ ] **Step 1: Testes** — `declara a pose acesso`; `mostra Oi, {primeiro nome}. e os dois botões` (textos do protótipo; primeiro nome = primeira palavra de `user.name`); `ao criar mostra Criando a planilha… e depois vai para /convite`; `com várias planilhas mostra Qual planilha usar? com Sua / De {dono}, compartilhada`; `planilha recusada mostra o aviso em vinho e Escolher outra`; estados de erro de carga continuam com "Tentar de novo".
- [ ] **Step 2–4:** RED, implementar conforme `docs/prototipos/primeiro-acesso.html` e os estados do protótipo de opções (saudação entra ~0,75 s, botões ~0,95 s), GREEN. Após `create()` com sucesso: `navigate('/convite', { state: { aposCriar: true } })`.
- [ ] **Step 5: Commit** — `feat: primeiro acesso com o visual aprovado`.

### Task 4: Convite

**Files:** Modify `src/app/protected/convite/page.tsx` e `hook.tsx`. Test: testes existentes + novos.
**Interfaces:** Consumes `useCena('topo')`; `location.state.aposCriar`.

- [ ] **Step 1: Testes** — `declara a pose topo`; `mostra o passo a passo com os 3 passos do protótipo`; `Convidar depois leva para a tela inicial do app` (hoje `/teste`); `voltar (‹) aparece só quando não veio da criação`; `convite enviado mostra Convite enviado para {nome ou e-mail} e Continuar`; erros existentes mantidos.
- [ ] **Step 2–4:** RED, implementar conforme `docs/prototipos/convite.html` (campo e botão ~0,85 s, passos ~1 s, "Convidar depois" ~1,15 s), GREEN.
- [ ] **Step 5: Commit** — `feat: convite com o visual aprovado`.

### Task 5: Ajustes e barra de navegação

**Files:**
- Create: `src/app/protected/ajustes/page.tsx`, `hook.tsx`; `src/shared/service/drive/service.ts` → método `listPeople(fileId)`
- Modify: `src/shared/router/protected-routes.tsx` (rota `/ajustes`), `src/shared/components/app-layout/app-layout.tsx` (barra inferior com "Contas" → `/teste` por enquanto e "Ajustes" → `/ajustes`; tirar os links provisórios "Convidar"/"Trocar planilha"/"Sair" de lá, que passam a viver nos Ajustes)
- Test: `src/test/app/protected/ajustes/hook.test.tsx`, `src/test/shared/service/drive/service.test.ts` (novo caso), teste do AppLayout atualizado

**Interfaces:**
- Produces: `driveService.listPeople(fileId: string): Promise<{ email: string; name: string; role: 'owner' | 'writer' | 'reader' }[]>` — GET `drive/v3/files/{id}/permissions` com `fields=permissions(emailAddress,displayName,role,type)`, só `type === 'user'`.
- Consumes: `useCena('ajustes')`, `useSession` (user, signOut), `useSpreadsheet` (active), `useRegisterSW` já usado no `UpdatePrompt` (versão/atualizar: reutilizar o estado do PWA; versão vem de `import.meta.env` via `environment` — adicionar `appVersion` lendo `package.json` version no build com `define`).

- [ ] **Step 1: Testes** — `declara a pose ajustes`; `mostra as iniciais e Lucas e Yasmin quando há duas pessoas`; `com uma pessoa mostra uma inicial e destaca Convidar`; `lista de acesso indisponível mostra só Você`; `Abrir no Drive abre https://docs.google.com/spreadsheets/d/{id}`; `Trocar planilha leva a /planilha`; `Sair chama signOut`; `listPeople filtra só usuários e manda os fields certos`.
- [ ] **Step 2–4:** RED, implementar conforme `docs/prototipos/ajustes.html` (ondas descem 0,9 s; iniciais chegam dos lados aos ~0,45 s com leve ultrapassagem; nome ~0,75 s; demais itens 0,85–1,2 s), GREEN. "Instalar na tela de início" abre um pequeno painel com o passo a passo do iPhone (Compartilhar → Adicionar à Tela de Início).
- [ ] **Step 5: Commit** — `feat: ajustes com o casal em destaque e barra de navegacao`.
