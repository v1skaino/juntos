# Teste de viabilidade (2026-12-11)

Resultado da Task 3 do plano de infra (`docs/superpowers/plans/2026-12-11-infra.md`):
uma página HTML solta em `public/spike/` (fora do React) para provar as premissas da
spec antes de construir em cima. Rodou com duas contas Google reais (Lucas e Yasmin),
no computador e nos iPhones. **Passou** — a página foi apagada depois.

## O que foi testado e o que deu

| # | Teste | Resultado |
| --- | --- | --- |
| 1 | Conta A cria a planilha marcada (`appProperties` `app=junto`) e compartilha; conta B abre pelo Picker e depois acha o arquivo em "Buscar marcadas"; grava e lê uma linha. | Passou. Depois do Picker, a planilha passa a aparecer para a conta B na busca por `appProperties` (o `drive.file` dá acesso ao que a pessoa abriu pelo Picker). |
| 2 | Conta B, em outro aparelho, acha a planilha em "Buscar marcadas" sem passar pelo Picker de novo. | Passou. O acesso dado pelo Picker vale para a conta, não para o aparelho. |
| 3 | iPhone com a página instalada na tela de início: login por popup. | Passou: o popup funcionou no PWA instalado do iOS. O app mesmo assim tem o login por redirecionamento para quando o navegador bloquear o popup (ver README). |
| 4 | Conta B abrindo pelo Picker no celular, no Safari e no app instalado. | Passou nos dois. |

## O que ficou de aprendizado

- **Consentimento granular**: na tela do Google a pessoa pode desmarcar o acesso ao
  Drive e mesmo assim terminar o login. O app trata isso na tela de login (mensagem
  fixa pedindo para marcar o acesso; ver `src/shared/contexts/session/types.ts`) em vez
  de quebrar depois.
- **Escopo**: o app pede só `drive.file` (acesso apenas às planilhas que o próprio
  Junto$ criou ou que a pessoa abriu pelo Picker), o suficiente para tudo acima.

## Decisões que saíram daqui

- A descoberta da planilha continua por `appProperties` (não foi preciso lembrar o ID
  do arquivo).
- Login por popup, inclusive no app instalado do iPhone; o redirecionamento fica para
  quando o navegador bloquear o popup.
- A página `public/spike/` e a sua exceção no service worker foram removidas.
