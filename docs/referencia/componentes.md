# Componentes das telas de contas

Referência das peças prontas de `src/shared/components/contas/` (mais os hooks
`src/shared/hooks/use-acao.ts`, `use-pessoas-do-casal.ts` e `use-voltar.ts`, o
util `src/shared/utils/valor-digitado.ts`, os nomes de
`src/shared/domain/contas/nomes-de-pessoas.ts` e o helper de teste
`src/test/helpers/render-com-contas.tsx`): para que cada uma
serve, as props, o que os testes garantem e um exemplo de uso.

**Regra: as telas usam estas peças em vez de recriar.** Precisou de um campo de
dinheiro, uma folha que sobe, uma lista de pílulas, uma linha de conta... a
peça já existe aqui. Só escreva um componente novo em `components/contas/`
quando nenhuma combinação destas resolver, e documente aqui quando isso
acontecer.

## Cores

Os componentes só usam as variáveis de tema definidas em `src/index.css`
(cada uma delas tem uma entrada equivalente em
`src/shared/config/brand/temas.ts`), nunca um hex direto:

- `onda-1` a `onda-4` — do topo mais escuro (ondas do cabeçalho) até o mais claro.
- `forte` — cor de destaque (botões principais, texto em destaque, ativo).
- `fundo` — fundo das telas.
- `vencida` — vermelho de erro/atraso (`ErroDaAcao`, botão "Apagar").
- `paga` — verde de "pago/concluído".
- `texto-secundario` — texto em cinza-azulado.
- `divisoria` — linhas e contornos finos.

## Acessibilidade já coberta

Não precisa reimplementar isso ao usar as peças abaixo:

- **Alvo de toque mínimo de 44×44** (`min-h-11`, e `min-w-11` quando o desenho
  é menor que isso) em todo botão tocável — inclusive o quadradinho de
  `LinhaDeConta`, que é visualmente menor.
- **`role="alert"`** em `ErroDaAcao`, para o leitor de tela anunciar o erro na
  hora que ele aparece.
- **`aria-pressed`** nos botões de escolha única (`SeletorSegmentado`,
  `Pilulas`, e o quadradinho de "paga" em `LinhaDeConta`).
- **Foco preso (focus trap) + Esc fecha + foco volta** em `Folha` (e em quem a
  usa por baixo: `PerguntaEscopo`, `ConfirmarExclusao`).
- **Reduzir movimento**: a animação de abrir a `Folha` usa o prefixo
  `motion-safe:` do Tailwind, que só aplica a transição quando a pessoa não
  pediu "reduzir movimento" no sistema — sem isso, a folha só aparece, sem
  deslizar.

## CampoValor

`src/shared/components/contas/campo-valor.tsx`

Campo de dinheiro: teclado numérico (`inputMode="decimal"`), aceita o texto
digitado de qualquer jeito comum em pt-BR e devolve centavos (ou `null` com o
campo vazio ou inválido — nunca `NaN`) via `lerValorDigitado`.

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `valor` | `Centavos \| null` | — |
| `onChange` | `(v: Centavos \| null) => void` | — |
| `rotulo` | `string` | — |
| `grande` | `boolean` | `false` |

`grande` é o visual das ondas dos formulários: texto branco e grande
(`text-[38px]`), em vez do campo branco com contorno de um formulário comum.

**Comportamento importante**

- Se `valor` mudar de fora (não por causa do que a própria pessoa digitou ali),
  o texto resincroniza. Se mudar por causa do que a pessoa acabou de digitar
  (o `onChange` disparado por este campo voltou pela prop `valor`), o texto
  digitado **não** é sobrescrito nem reformatado na hora.
- Ao perder o foco (`blur`), o texto reformata para o padrão (`"1.500,00"`).
  Texto inválido no blur **não** é reformatado — continua como a pessoa deixou.
- Sem valor inicial, começa vazio (não mostra `"0,00"`).

**Exemplo**

```tsx
function CampoDoValor() {
  const [valor, setValor] = useState<Centavos | null>(null)

  return (
    <CampoValor
      valor={valor}
      onChange={setValor}
      rotulo="Valor"
      grande
    />
  )
}
```

**Nos protótipos**: o visual `grande` é o valor editável em branco no topo das
ondas em `docs/prototipos/cadastro.html` ("Nova conta", "Novo cartão") e
`docs/prototipos/dividas.html` ("Abater"). O visual comum (campo branco com
contorno) é o `.field` de "Valor pago" em `docs/prototipos/contas.html` e
`docs/prototipos/cartoes.html` ("Pagar fatura", "Ajustar valor").

## ValorGrande

`src/shared/components/contas/valor-grande.tsx`

Valor em destaque, **não editável**, nas ondas do topo das telas (ex.: "Saldo
do mês", "Falta pagar"): rótulo pequeno em cima, valor grande embaixo, sempre
formatado via `formatarReais`.

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `rotulo` | `string` | — |
| `valor` | `Centavos` | — |
| `sinal` | `boolean` | `false` |

**Comportamento importante**

- `sinal` mostra `"+"` na frente de valores **positivos** (ex.: `"+ R$
  1.840,00"` no saldo do mês). Valores negativos já saem com o sinal de menos
  (`− R$ 50,00`) via `formatarReais`, com ou sem `sinal` — `sinal` nunca
  adiciona um `+` a um valor negativo.
- Sem `sinal`, mostra só o valor formatado (ex.: um gasto do mês, sempre
  positivo visualmente).

**Exemplo**

```tsx
<ValorGrande rotulo="Saldo do mês" valor={saldoDoMes} sinal />
```

**Nos protótipos**: `"Falta pagar"` em `docs/prototipos/contas.html`, `"Saldo
do mês"` em `docs/prototipos/resumo.html`, `"Faturas de dezembro"` em
`docs/prototipos/cartoes.html`, `"Vocês devem"` em `docs/prototipos/dividas.html`.

## SeletorMes

`src/shared/components/contas/seletor-mes.tsx`

O pill `"Dezembro ▾"` do topo das telas com contas por mês, com setas para o
mês anterior/seguinte.

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `mes` | `Mes` (`string`, formato `"AAAA-MM"`) | — |
| `onChange` | `(m: Mes) => void` | — |

**Comportamento importante**

- Mostra só o nome do mês (`"Dezembro ▾"`) quando o ano é o de hoje; mostra o
  ano (`"Junho 2025 ▾"`) quando não é.
- As setas atravessam o ano sem problema (dezembro → janeiro, e volta).

**Exemplo**

```tsx
<SeletorMes mes={mesAtual} onChange={setMesAtual} />
```

**Nos protótipos**: o pill `"Dezembro ▾"` no cabeçalho de
`docs/prototipos/contas.html`, `docs/prototipos/resumo.html` e
`docs/prototipos/dividas.html`.

## SeletorSegmentado

`src/shared/components/contas/seletor-segmentado.tsx`

Faixa branca com o ativo preenchido na cor forte do tema — escolha única entre
poucas opções fixas (ex.: "A pagar | Entradas | Dívidas").

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `opcoes` | `OpcaoSegmentada<T>[]` (`{ valor: T; rotulo: string }`) | — |
| `valor` | `T` | — |
| `onChange` | `(v: T) => void` | — |

**Comportamento importante**

- O botão ativo tem `aria-pressed="true"`; os demais, `"false"`.
- `role="group"` na faixa inteira.

**Exemplo**

```tsx
<SeletorSegmentado
  opcoes={[
    { valor: 'apagar', rotulo: 'A pagar' },
    { valor: 'entradas', rotulo: 'Entradas' },
    { valor: 'dividas', rotulo: 'Dívidas' },
  ]}
  valor={aba}
  onChange={setAba}
/>
```

**Nos protótipos**: a faixa `A pagar | Entradas | Dívidas` em
`docs/prototipos/contas.html` e `docs/prototipos/dividas.html`.

## Pilulas

`src/shared/components/contas/pilulas.tsx`

Escolha única em pílulas (faixa branca com inset; a ativa vem preenchida na
cor forte). Com `buscar`, mostra um campo que filtra as pílulas ao digitar.
Com `novo` (e uma busca sem nenhuma pílula igual), sugere criar com esse nome
em vez da pílula estática — evitando cadastrar duplicada.

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `opcoes` | `OpcaoPilula<T>[]` (`{ valor: T; rotulo: string }`) | — |
| `valor` | `T \| null` | — |
| `onChange` | `(v: T) => void` | — |
| `novo` | `NovaPilula \| undefined` (`{ rotulo: string; onCriar(nome: string): void }`) | — |
| `buscar` | `boolean` | `false` |

**Comportamento importante**

- Sem `buscar`, o campo de busca não aparece.
- Com `buscar`, digitar filtra as pílulas pelo rótulo (sem diferenciar
  maiúscula/minúscula).
- Com `novo` e `buscar`, uma busca que não bate com nenhuma pílula existente
  mostra um botão `"+ Nova <o que foi digitado>"`; se já existe uma pílula com
  esse nome exato, o botão de criar não aparece.
- Sem `buscar` (ou com a busca vazia), `novo` aparece como uma pílula estática
  (o `rotulo` dele, ex.: `"+ Nova pessoa"`); tocá-la abre um campo de texto já
  focado para digitar o nome.
- Nesse campo, Enter confirma; confirmar com o nome vazio (ou só espaços) não
  faz nada e não fecha o campo. Confirmar com texto chama `novo.onCriar(nome)`
  já sem espaços nas pontas e fecha o campo.

**Exemplo**

```tsx
<Pilulas
  opcoes={pessoas.map((p) => ({ valor: p.id, rotulo: p.nome }))}
  valor={donoId}
  onChange={setDonoId}
  buscar
  novo={{ rotulo: '+ Nova pessoa', onCriar: criarPessoa }}
/>
```

**Nos protótipos**: as fileiras `.chips` de `docs/prototipos/cadastro.html`
("De quem é", "Categoria", "Pagamento", "Emprestado para (opcional)" — essa
última já mostra o padrão `novo` com `"+ Nova pessoa"`).

## EscolherPessoa

`src/shared/components/contas/escolher-pessoa.tsx`

"Emprestado para" (e qualquer escolha de "com quem"): pílulas com
**Ninguém**, as pessoas de fora cadastradas (`dados.pessoas`, sem as
arquivadas/apagadas) e **o outro do casal** (de `usePessoasDoCasal`, sem quem está
usando). Com `permitirNova`, "+ Nova pessoa" cadastra na hora via
`acoes.salvarPessoa`, sugerindo as parecidas para não duplicar.

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `valor` | `string \| null` (id de `Pessoa`, e-mail do casal, ou `null` = ninguém) | — |
| `onChange` | `(v: string \| null) => void` | — |
| `permitirNova` | `boolean` | `false` |

**Comportamento importante**

- "Ninguém" devolve `null`; a pessoa do casal devolve o e-mail; a de fora, o id.
- Pessoa arquivada só aparece se for a escolhida (`valor`).
- "+ Nova pessoa" abre o campo "Nome da pessoa" (focado) e o botão
  "Adicionar". Ao digitar (2 letras ou mais), mostra "Já cadastrada:" com as
  pessoas de nome parecido — comparado por `normalizarNome` (sem acento, sem
  caixa, espaços juntados; de `nomes-de-pessoas.ts`) — e tocar numa delas
  escolhe sem criar.
- "Adicionar" (ou Enter) com um nome igual a um já cadastrado e ativo (mesmo
  normalizado, `pessoaComNome`) escolhe o existente; com nome novo chama
  `acoes.salvarPessoa({ nome })` (espaços sobrando tirados), escolhe a pessoa
  criada e fecha o campo. Recusa aparece logo abaixo (`ErroDaAcao`) e o campo
  continua com o que foi digitado. Esc fecha o campo.
- Precisa de `ContasContext` e da sessão (usa `useContas`, `useSession` e
  `usePessoasDoCasal`).

**Exemplo**

```tsx
<EscolherPessoa valor={emprestadoPara} onChange={setEmprestadoPara} permitirNova />
```

**Nos protótipos**: "Emprestado para (opcional)" em
`docs/prototipos/cadastro.html` ("Ninguém", "Mãe da Yasmin", "Yasmin",
"+ Nova pessoa").

## Folha

`src/shared/components/contas/folha.tsx`

Folha que sobe de baixo (topo curvo), com o fundo escurecido atrás. Base de
`PerguntaEscopo` e `ConfirmarExclusao`.

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `aberto` | `boolean` | — |
| `titulo` | `string \| undefined` | — |
| `onFechar` | `() => void` | — |
| `children` | `ReactNode` | — |
| `porCima` | `ReactNode \| undefined` | — |

`porCima` é um conteúdo solto por cima da folha, fora do painel que desliza
(ex.: o "+" girado que vira "Fechar" no `MenuLancar`). Fica dentro do diálogo
e do foco preso, depois do conteúdo da folha.

**Comportamento importante**

- Fechada (`aberto={false}`), não renderiza nada (`role="dialog"` não existe
  no DOM).
- Aberta, tem `role="dialog"` e `aria-modal="true"` (no contêiner que cobre a
  tela: fundo, painel e `porCima`).
- Ao abrir, o foco vai para o primeiro focável do painel.
- Foco preso dentro dela (painel + `porCima`): Tab no último elemento focável
  volta pro primeiro; Shift+Tab no primeiro vai pro último.
- Esc fecha (chama `onFechar`) e, ao fechar, o foco volta para quem a abriu.
- Clicar no fundo escurecido (`data-testid="folha-fundo"`) também chama
  `onFechar`.

**Exemplo**

```tsx
<Folha aberto={aberto} titulo="Editar categoria" onFechar={() => setAberto(false)}>
  <CampoValor valor={valor} onChange={setValor} rotulo="Valor" />
</Folha>
```

**Nos protótipos**: a folha curva que sobe ao tocar no `+` em
`docs/prototipos/cadastro.html` (cena "1. Ao tocar no +") é o mesmo padrão
visual (fundo escurecido + painel com topo curvo subindo).

## PerguntaEscopo

`src/shared/components/contas/pergunta-escopo.tsx`

Pergunta mostrada depois do "Salvar", ao editar ou apagar uma conta parcelada,
assinatura ou recebimento fixo: mostra o que mudou e pede o escopo
(`EscopoEdicao`, de `editar-regra.ts`). É uma `Folha` por baixo.

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `mudancas` | `string[]` | — |
| `onEscolher` | `(e: EscopoEdicao) => void` | — |
| `onCancelar` | `() => void` | — |
| `escopos` | `EscopoEdicao[] \| undefined` | os três |

`EscopoEdicao` é `'este' \| 'proximos' \| 'todos'`. `escopos` limita as
opções (sempre na ordem fixa dos botões) — ex.: ao mudar tipo, parcelas ou
cartão de uma conta, "Só este mês" não faz sentido e o formulário passa
`['proximos', 'todos']`.

**Comportamento importante**

- `mudancas` vazio não mostra a lista de resumo (só as três opções).
- As três opções chamam `onEscolher` com `'este'`, `'proximos'` e `'todos'`,
  nessa ordem de botões ("Só este mês", "Este e os próximos", "Todos os
  meses").
- "Cancelar" chama `onCancelar`.

**Exemplo**

```tsx
<PerguntaEscopo
  mudancas={[`Valor: ${formatarReais(valorAntigo)} → ${formatarReais(valorNovo)}`]}
  onEscolher={(escopo) => salvar(escopo)}
  onCancelar={() => setPerguntando(false)}
/>
```

**Nos protótipos**: não ilustrado diretamente — os protótipos atuais não
cobrem o fluxo de escolha de escopo numa edição.

## ConfirmarExclusao

`src/shared/components/contas/confirmar-exclusao.tsx`

Confirmação pedida antes de qualquer exclusão. Depois dela, quem chamar
mostra o aviso "Desfazer" por 10 s via `AvisoDesfazer`. É uma `Folha` por
baixo.

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `aberto` | `boolean` | — |
| `texto` | `string` | — |
| `titulo` | `string \| undefined` | `'Confirmar exclusão'` |
| `rotuloConfirmar` | `string \| undefined` | `'Apagar'` |
| `onConfirmar` | `() => void` | — |
| `onCancelar` | `() => void` | — |

`titulo` e `rotuloConfirmar` servem para exclusões que não são "apagar"
(ex.: desmarcar o pagamento de uma fatura: "Desmarcar pagamento" /
"Desmarcar").

**Comportamento importante**

- Fechada, não mostra nada.
- Botão vinho (`bg-vencida`, texto `rotuloConfirmar`) chama `onConfirmar`;
  "Cancelar" chama `onCancelar`.
- `titulo` e `rotuloConfirmar` trocam o título e o botão quando a exclusão não é
  "apagar" (ex.: "Desmarcar pagamento" / "Desmarcar", que também tem "Desfazer").

**Exemplo**

```tsx
<ConfirmarExclusao
  aberto={confirmando}
  texto="Apagar esta conta?"
  onConfirmar={async () => {
    const ok = await apagar.executar(conta.id)
    if (ok) avisarExclusao('Conta apagada')
    setConfirmando(false)
  }}
  onCancelar={() => setConfirmando(false)}
/>
```

**Nos protótipos**: o link "Apagar conta" ao fim do detalhe em
`docs/prototipos/contas.html` ("2. Detalhe / pagar") é o que abriria esta
folha — a folha de confirmação em si não está desenhada no protótipo.

## AvisoDesfazer (provider + hook)

`src/shared/components/contas/aviso-desfazer.tsx`

Toda exclusão passa por aqui depois de confirmada: mostra `"{texto} ·
Desfazer"` por 10 segundos; tocar em "Desfazer" antes disso chama
`useContas().desfazer()`.

**`AvisoDesfazerProvider`**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `children` | `ReactNode` | — |

**`useAvisoDesfazer()`** devolve `{ avisarExclusao(texto: string): void }`.

**Importante: onde montar.** Já está montado — uma vez só, em
`ContasRoutes` (`src/shared/router/protected-routes.tsx`), logo dentro do
`EstadoDasContas` e em volta da `TransicaoDeTela` e da `BarraNavegacao`
(ver [Navegação](#navegação)). Toda tela das contas já pode chamar
`useAvisoDesfazer()`; não monte outro. Ele chama `useContas()` no próprio
corpo, então nunca pode ir para o `AppLayout` (que também cobre `/planilha` e
`/convite`, sem contas carregadas). Chamar `useAvisoDesfazer()` fora do
provider lança erro.

O aviso fica acima da barra de navegação (e do "+"):
`bottom-[calc(110px+env(safe-area-inset-bottom))]`.

**Comportamento importante**

- Uma nova exclusão substitui o aviso anterior e **reinicia** a contagem de
  10 s (não soma ao tempo que já tinha passado da anterior).
- Desmontar com o aviso pendente limpa o timer (sem vazar o `setTimeout`).
- Tocar "Desfazer" chama `useContas().desfazer()` e esconde o aviso na hora.

**Exemplo**

```tsx
function BotaoApagar({ conta }: { conta: Conta }) {
  const { acoes } = useContas()
  const { avisarExclusao } = useAvisoDesfazer()
  const apagar = useAcao(() => acoes.apagarConta(conta.id, 'todos'))

  return (
    <button
      type="button"
      disabled={apagar.ocupado}
      onClick={async () => {
        const ok = await apagar.executar()
        if (ok) avisarExclusao('Conta apagada')
      }}
    >
      Apagar
    </button>
  )
}
```

**Nos protótipos**: não ilustrado — os protótipos não mostram o aviso
"Desfazer" (é um toast que só aparece depois de uma exclusão real).

## ErroDaAcao

`src/shared/components/contas/erro-da-acao.tsx`

Mensagem de erro de uma ação (`useAcao`), em vinho, logo abaixo do botão que a
disparou.

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `erro` | `string \| null` | — |

**Comportamento importante**

- `erro={null}` não renderiza nada.
- Com erro, usa `role="alert"` (o leitor de tela anuncia assim que aparece) e
  a classe `text-vencida`.

**Exemplo**

```tsx
<button type="button" disabled={salvar.ocupado} onClick={() => salvar.executar(conta)}>
  Salvar
</button>
<ErroDaAcao erro={salvar.erro} />
```

**Nos protótipos**: não ilustrado diretamente — nenhum protótipo estático
mostra o estado de erro de uma ação.

## LinhaDeConta

`src/shared/components/contas/linha-de-conta.tsx`

Linha de uma conta (a pagar, a receber ou dívida): dia, nome e situação, de
quem é e o valor, com o quadradinho para marcar/desmarcar como paga direto na
lista, sem abrir o detalhe.

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `dia` | `number` | — |
| `nome` | `string` | — |
| `situacao` | `SituacaoLinha` (`{ texto: string; tom: TomDaSituacao }`) | — |
| `dono` | `string \| undefined` | — |
| `valor` | `Centavos` | — |
| `paga` | `boolean` | — |
| `onTogglePaga` | `(() => void) \| undefined` | — |
| `onClick` | `(() => void) \| undefined` | — |
| `acao` | `AcaoDaLinha \| undefined` (`{ rotulo: string; onClick(): void; desabilitada?: boolean }`) | — |
| `rotuloMarcada` | `string \| undefined` | `'Paga'` |

`TomDaSituacao` é `'vencida' \| 'atencao' \| 'neutro' \| 'paga'` — cada um
colore o dia e o texto da situação (`vencida` → `text-vencida`, `atencao` →
`text-forte`, `neutro` → `text-texto-secundario`, `paga` → `text-paga`).

**Comportamento importante**

- O valor é formatado via `formatarReais` (ex.: `24100` vira `"R$ 241,00"`).
- O botão do quadradinho tem `aria-pressed` (`true`/`false` conforme `paga`) e
  `aria-label` (`"Paga"` quando já paga, `"Marcar como paga"` quando não) —
  sempre com `min-h-11 min-w-11`, mesmo o desenho visual sendo um quadrado de
  24px.
- Sem `onClick`, o botão da linha (nome + situação) fica `disabled` — não dá
  pra tocar nela.
- `paga` deixa o nome/situação com `opacity-55`.
- Sem `dono`, a etiqueta de quem é não aparece (a aba Entradas põe o dono no
  texto da situação, como no protótipo).
- Com `acao`, um botão pequeno na cor forte (`"Recebi"`, `"Retomar"`) fica no
  lugar do quadradinho, com alvo de toque `min-h-11`; `desabilitada` o
  desliga.
- `rotuloMarcada` troca o nome do quadradinho marcado para o leitor de tela
  (ex.: `"Recebido"` na aba Entradas); desmarcado continua
  `"Marcar como paga"`.

**Exemplo**

```tsx
<LinhaDeConta
  dia={15}
  nome="Luz"
  situacao={{ texto: 'vence em 4 dias · 34% acima', tom: 'neutro' }}
  dono="junto$"
  valor={24100}
  paga={false}
  onTogglePaga={() => pagar.executar(parcela, valor, hoje)}
  onClick={() => abrirDetalhe(conta)}
/>
```

**Nos protótipos**: as listas "A pagar" e "Entradas" em
`docs/prototipos/contas.html`.

## BarraDeLimite

`src/shared/components/contas/barra-de-limite.tsx`

Barra do limite do cartão: proporção usada (0–100%).

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `usado` | `Centavos` | — |
| `limite` | `Centavos` | — |

**Comportamento importante**

- `role="progressbar"` com `aria-valuenow`/`aria-valuemin`/`aria-valuemax`.
- Nunca passa de 100%, mesmo com `usado` maior que `limite`.
- `limite={0}` não quebra (vira 0%, em vez de dividir por zero).

**Exemplo**

```tsx
<BarraDeLimite usado={cartao.usado} limite={cartao.limite} />
```

**Nos protótipos**: as barras `.bar` sob cada cartão em
`docs/prototipos/cartoes.html` ("1. Lista de cartões") e na seção "Cartões" do
`docs/prototipos/resumo.html`.

## ConviteVazio

`src/shared/components/contas/convite-vazio.tsx`

Estado vazio de uma tela (planilha nova, sem nada cadastrado ainda): nunca
tela em branco nem erro, sempre um convite para lançar.

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `texto` | `string` | — |
| `rotuloBotao` | `string` | — |
| `onLancar` | `() => void` | — |

**Comportamento importante**

- Mostra o `texto` e um botão (`rotuloBotao`) que chama `onLancar`.

**Exemplo**

```tsx
<ConviteVazio
  texto="Nada por aqui ainda."
  rotuloBotao="Lançar a primeira conta"
  onLancar={() => abrirCadastro('conta')}
/>
```

**Nos protótipos**: não ilustrado — os protótipos sempre mostram as listas já
com contas de exemplo, não o estado vazio.

## Peças de formulário (formulario.tsx)

`src/shared/components/contas/formulario.tsx`

As peças visuais dos formulários de lançamento (conta, cartão, entrada e
recebimento fixo), num lugar só: cabeçalho "‹ Título" nas ondas, campo branco
com rótulo pequeno, rótulo das fileiras de pílulas e os botões de baixo.
Antes ficavam repetidas em `lancar/campos.tsx` e
`lancar/entrada/campos-da-entrada.tsx`; este último agora só guarda o que é
da entrada (`CamposComuns` e o interruptor `NotaFiscal`).

| Peça | O que é |
| --- | --- |
| `ordem(n)` | `style` com `--ordem: n` (entrada em sequência da `TransicaoDeTela`). |
| `Cabecalho` | `{ titulo: string; onVoltar(): void }` — "‹" (botão "Voltar", 44 px) + título centralizado, em branco nas ondas; entra com `--ordem: 0`. |
| `Campo` | `{ rotulo: string; dica?: ReactNode; children; className? }` — caixa branca com contorno `divisoria`; o `<label>` envolve o campo (o rótulo nomeia o `<input>`). |
| `CLASSE_ENTRADA` | classe do `<input>` dentro de um `Campo` (17 px, sem contorno). |
| `RotuloDaFileira` | rótulo de 13 px acima de uma fileira de `Pilulas`. |
| `BOTAO_PRINCIPAL` / `BOTAO_SECUNDARIO` | classes dos botões de 50 px: preenchido na cor `forte` / branco com texto `forte`. Largura cheia. |
| `BotaoSalvar` | `{ ocupado: boolean; onClick(); children }` — o `BOTAO_PRINCIPAL` com o espaço de cima do protótipo, desabilitado enquanto `ocupado`. |

**Exemplo**

```tsx
<Cabecalho titulo="Nova conta" onVoltar={voltar} />
<Campo rotulo="Descrição">
  <input type="text" value={descricao} onChange={…} className={CLASSE_ENTRADA} />
</Campo>
<RotuloDaFileira>De quem é</RotuloDaFileira>
<Pilulas opcoes={donos} valor={dono} onChange={setDono} />
<BotaoSalvar ocupado={salvar.ocupado} onClick={() => void salvar.executar()}>Salvar</BotaoSalvar>
```

As telas de dívidas (e Pessoas, nos Ajustes) têm o seu cabeçalho com link em
`src/app/protected/dividas/pecas.tsx` (`voltarPara` fixo em vez de
`onVoltar`).

**Nos protótipos**: `.field`, `.glbl` e os botões de `docs/prototipos/cadastro.html`;
"2. Entrada com nota" de `docs/prototipos/empresa.html`.

## useVoltar

`src/shared/hooks/use-voltar.ts`

**Assinatura**: `useVoltar(padrao: string): () => void` — volta para quem
abriu o formulário: o `voltarPara` do `state` da rota; senão a tela anterior
do histórico; aberto direto (sem histórico), vai para `padrao` (com
`replace`). Usado pelos formulários de conta, cartão, entrada e recebimento.

## Nomes das pessoas de fora (nomes-de-pessoas.ts)

`src/shared/domain/contas/nomes-de-pessoas.ts`

Um lugar só para comparar e limpar nomes de `Pessoa` (usado pelo "+ Nova
pessoa" do `EscolherPessoa`, pela tela Ajustes → Pessoas e pela nova dívida):

- `normalizarNome(nome)` — sem acento, sem caixa, espaços juntados
  (`"  Mãe  da YASMIN "` → `"mae da yasmin"`).
- `limparNome(nome)` — o que se grava: pontas sem espaço e os do meio juntados.
- `pessoaAtiva(p)` — nem apagada nem arquivada.
- `pessoaComNome(pessoas, nome, excetoId?)` — a pessoa ativa com o mesmo nome
  normalizado (fora a de `excetoId`), para não cadastrar repetida.

## useAcao

`src/shared/hooks/use-acao.ts`

Envolve uma ação de `useContas().acoes` para a tela: enquanto ela roda,
`ocupado` fica `true` (pra desabilitar o botão); se ela lançar, guarda a
mensagem do `Error` (ou a mensagem padrão, `'Não foi possível concluir a
ação.'`) em `erro` e libera o botão de novo, sem derrubar a tela.

**Assinatura**: `useAcao<A extends unknown[]>(fn: (...a: A) => Promise<unknown>): ResultadoAcao<A>`

`ResultadoAcao<A>` é `{ executar(...a: A): Promise<boolean>; ocupado: boolean;
erro: string | null; limpar(): void }`.

**Comportamento importante**

- `executar` devolve `true` em sucesso e `false` em erro — nunca relança.
- Erro sem ser instância de `Error` (ex.: alguém rejeitou a promise com uma
  string) cai na mensagem padrão.
- `limpar()` só apaga o `erro` (não mexe em `ocupado`).

**Exemplo**

```tsx
const { acoes } = useContas()
const salvar = useAcao((conta: ParaSalvar<Conta>) => acoes.salvarConta(conta))

<button type="button" disabled={salvar.ocupado} onClick={() => salvar.executar(conta)}>
  {salvar.ocupado ? 'Salvando…' : 'Salvar'}
</button>
<ErroDaAcao erro={salvar.erro} />
```

## usePessoasDoCasal

`src/shared/hooks/use-pessoas-do-casal.ts`

As duas pessoas do casal (e-mail + primeiro nome), para mostrar "Lucas",
"Yasmin" em seletores, legendas e nomes de cartão ("Inter de Yasmin") e para
usar o e-mail como visão do `resumoDoMes`.

**Assinatura**: `usePessoasDoCasal(dados: DadosContas | null): PessoaDoCasal[]`,
com `PessoaDoCasal = { email: string; nome: string }`. Também exporta
`primeiroNome(nome, email)`, `nomeDeQuem(id, casal, dados)`,
`useNomeDe(dados)` e `parceiroDoCasal(doDrive, eu, dados)`. **É o lugar** do
nome curto de uma pessoa ou e-mail: as telas usam `useNomeDe` (ou
`nomeDeQuem` com `usePessoasDoCasal`) em vez de escrever o seu próprio
"primeiro nome". Assim o nome do outro do casal vem do Drive em toda tela
(`ysouza93@…` com nome "Yasmin Souza" no Drive → "Yasmin", nunca "Ysouza93").

**`useNomeDe(dados: DadosContas | null): (id: string) => string`** — atalho
para `(id) => nomeDeQuem(id, usePessoasDoCasal(dados), dados)`: dono de
conta/cartão/entrada, quem pagou, credor ou pessoa de uma dívida.

**`parceiroDoCasal(doDrive: string[], eu: string, dados: DadosContas | null): string | undefined`**
— e-mail do outro do casal. `doDrive` são os e-mails da lista de acesso da
planilha (vazia se não deu para ler). Um só além de `eu` → ele; dois ou mais
(ex.: alguém com acesso só de leitura) → o que mais aparece nos dados (empate
ou nada nos dados → o primeiro da lista); lista vazia → o e-mail que mais
aparece nos dados.

**`nomeDeQuem(id: string, casal: PessoaDoCasal[], dados: DadosContas | null): string`**
— nome curto de um dono ou de um "Emprestado para": `'junto'` → `"junto$"`;
id de `Pessoa` de fora → o nome dela; e-mail do casal → o primeiro nome da
lista `casal`; outro e-mail → o começo dele com maiúscula.

**Comportamento importante**

- Quem está logado vem primeiro; o outro vem em seguida (ou a lista tem só
  um quando ainda não há outro).
- O outro sai da lista de acesso da planilha (`driveService.listPeople`, uma
  busca por planilha enquanto o app está aberto; falha não fica guardada) ou,
  sem ela, do e-mail do casal que mais aparece nos dados (dono, credor, quem
  pagou, quem criou, preferências) — nunca uma `Pessoa` de fora nem `'junto'`.
  Com 3+ pessoas na lista de acesso, o outro é a que mais aparece nos dados
  (`parceiroDoCasal`), não simplesmente a primeira.
- Nome: primeiro nome do Google; se não houver (ou se o "nome" for um
  e-mail), o começo do e-mail com maiúscula (`lucas.v@x.com` → `Lucas`).
- Funciona fora do `SpreadsheetProvider` (só pelos dados), por isso os
  testes de tela com `renderComContas` já mostram os nomes.

**Exemplo**

```tsx
const pessoas = usePessoasDoCasal(dados)
const opcoes = [
  { valor: 'casal', rotulo: 'Casal' },
  ...pessoas.map((p) => ({ valor: p.email, rotulo: p.nome })),
  { valor: 'junto', rotulo: 'junto$' },
]
```

**Usado em**: `useNomeDe` nas abas A pagar e Entradas e no detalhe da conta
(`src/app/protected/contas/`), e no `useNomeDaPessoa` das Dívidas
(`src/app/protected/dividas/hook.tsx`); `nomeDeQuem` nos donos dos
formulários de entrada e recebimento (`src/app/protected/lancar/entrada/opcoes.ts`);
o seletor de visão e os nomes do Resumo
(`src/app/protected/resumo/hook.tsx`, via `nomeDeQuem`); os donos e
"Emprestado para" dos Cartões e da fatura (`src/app/protected/cartoes/hook.tsx`,
`src/app/protected/cartoes/fatura/hook.tsx`, via `nomeDeQuem`); as iniciais,
"Lucas e Yasmin" e a lista de acesso dos Ajustes
(`src/app/protected/ajustes/hook.tsx`, via `primeiroNome` e `parceiroDoCasal` —
os Ajustes buscam a lista de acesso por conta própria porque precisam do papel
de cada um).

## lerValorDigitado / escreverValor

`src/shared/utils/valor-digitado.ts`

Conversão entre o texto digitado (pt-BR) e `Centavos` — é o que `CampoValor`
usa por baixo; use direto se precisar ler/formatar um valor fora de um campo.

**`lerValorDigitado(texto: string): Centavos | null`** — lê um valor digitado
de qualquer jeito comum em pt-BR (`"1.234,56"`, `"1234,5"`, colado com `"R$
50"`) e devolve centavos inteiros. Texto vazio ou que não dá pra entender
devolve `null` (nunca `NaN`), pra bloquear o salvar em vez de gravar lixo.

**`escreverValor(c: Centavos): string`** — formata centavos como
`"1.234,56"` (sem `"R$"`, pra dentro de um campo editável; pra exibição use
`formatarReais`, de `src/shared/domain/contas/dinheiro.ts`).

**Comportamento importante** (confirmado pelos testes): `"1.234,56"` → `123456`,
`"1234,5"` → `123450` (um dígito de centavo é completado com zero), `"R$ 50"` →
`5000`, `"0,07"` → `7`; texto vazio ou `"abc"` → `null`.

**Exemplo**

```ts
lerValorDigitado('1.234,56') // 123456
escreverValor(123456) // '1.234,56'
```

## renderComContas (teste)

`src/test/helpers/render-com-contas.tsx`

Helper de teste: monta `ContasContext` (com `status: 'ready'`), a sessão
(logada) e o `MemoryRouter`, pra testes de tela não precisarem repetir esse
arranjo.

**Assinatura**: `renderComContas(ui: ReactElement, opcoes?: OpcoesRenderComContas): RenderResult`

`OpcoesRenderComContas` é `{ dados?: Partial<DadosContas>; acoes?:
Partial<AcoesContas>; email?: string; rota?: string }` — `email` tem padrão
`'lucas@x.com'` e `rota` tem padrão `'/'`.

**Comportamento importante**

- Todas as ações de `AcoesContas` já vêm resolvidas por padrão (um
  `vi.fn().mockResolvedValue(undefined)` cada); cada teste sobrescreve só a
  ação que precisa simular (sucesso específico, ou `mockRejectedValue` para
  testar erro).
- `dados` sobrescreve só os campos passados por cima de `dadosVazios()` (de
  `src/test/shared/domain/contas/dados-de-teste.ts`) — o resto fica vazio.

**Exemplo**

```tsx
it('mostra erro ao salvar', async () => {
  const salvarConta = vi.fn().mockRejectedValue(new Error('Essa conta já está paga.'))
  renderComContas(<TelaDeConta />, { acoes: { salvarConta } })

  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Essa conta já está paga.')
})
```

## Padrão de uma ação na tela

A combinação comum numa tela: `useAcao` por cima da ação de
`useContas().acoes`, um botão que desabilita enquanto `ocupado` e
`ErroDaAcao` logo abaixo pra mostrar a recusa, se houver.

```tsx
function BotaoPagar({ parcela, valor, hoje }: Props) {
  const { acoes } = useContas()
  const pagar = useAcao(() => acoes.pagarParcela(parcela, valor, hoje))

  return (
    <div>
      <button type="button" disabled={pagar.ocupado} onClick={() => pagar.executar()}>
        {pagar.ocupado ? 'Marcando…' : 'Marcar como paga'}
      </button>
      <ErroDaAcao erro={pagar.erro} />
    </div>
  )
}
```

Cada ação disponível em `useContas().acoes` — o que ela faz, as regras que
recusa e as mensagens exatas de erro — está em
[`docs/referencia/comandos.md`](./comandos.md).

## Navegação

A moldura das telas das contas fica em `src/shared/components/app-layout/` e é
montada uma vez só, em `ContasRoutes` (`src/shared/router/protected-routes.tsx`),
nesta ordem:

```tsx
<ContasProvider>
  <TemaProvider>
    <EstadoDasContas>
      <AvisoDesfazerProvider>
        <TransicaoDeTela />
        <BarraNavegacao />
      </AvisoDesfazerProvider>
    </EstadoDasContas>
  </TemaProvider>
</ContasProvider>
```

Tudo isso fica dentro do `AppLayout` (que só mostra o aviso de reconectar no
topo e o conteúdo). `/planilha` e `/convite` ficam no `AppLayout` mas **fora**
de `ContasRoutes`: não têm barra, nem transição, nem carregam as contas.

Uma tela nova das contas só precisa registrar a sua rota dentro de
`ContasRoutes` e declarar a pose com `useCena(pose)`; barra, transição,
carregamento e aviso "Desfazer" já vêm de graça. Com planilha ativa, qualquer
caminho desconhecido vai para `/resumo` por um `<Route path="*">` **dentro**
de `ContasRoutes`: ir para uma rota que ainda não existe e voltar não desmonta
o `ContasProvider` nem relê a planilha.

### BarraNavegacao

`src/shared/components/app-layout/barra-navegacao.tsx`

Barra fixa no rodapé com o recorte curvo no centro e o "+" redondo (cor
`onda-1`) encaixado nele. Resumo e Contas à esquerda, Cartões e Ajustes à
direita (ícones lucide, rótulo de 12 px, aba ativa na cor `forte`; as telas de
dentro de uma aba, como `/contas/:id`, também marcam a aba; as dívidas, `/dividas/*`, marcam Contas). Tocar no "+" abre
o `MenuLancar` (`aria-expanded`). Aberto, a barra fica atrás do escurecido e
o "+" girado 45° na cor `forte`, que vira "Fechar", é desenhado pelo próprio
menu no mesmo lugar, dentro do diálogo (último focável do foco preso). Ao
fechar, o foco volta para o "+" da barra. O menu fecha sozinho quando a rota
muda (link, voltar do navegador).

- Some nas rotas `/lancar/*` (as telas de lançamento não têm barra).
- Deixa um espaço de 90 px (mais a área segura do iPhone) no fim da página,
  para o conteúdo não ficar escondido atrás dela.
- Em tela larga fica centralizada, com no máximo 480 px.

**Props**: nenhuma (lê a rota atual do router).

**Exemplo**

```tsx
// já montada em ContasRoutes; não monte de novo dentro de uma tela
<BarraNavegacao />
```

**Nos protótipos**: `docs/prototipos/resumo.html` (a barra, `.nav`/`.plus`) e
`docs/prototipos/cadastro.html` ("1. Ao tocar no +", o "+" girado).

### MenuLancar

`src/shared/components/app-layout/menu-lancar.tsx`

A folha "O que você quer lançar?" (usa a `Folha`: escurece a tela, sobe com
topo curvo, Esc e toque fora fecham, foco preso nela). Cinco opções, cada uma
leva à sua tela e fecha a folha. O "+" girado ("Fechar") vai no `porCima` da
`Folha`, no lugar do "+" da barra, e gira ao aparecer (`mais-gira`, só sem
"reduzir movimento"). A lista deixa 78 px + a área segura do iPhone embaixo,
para o "+" nunca cobrir a última opção.

| Opção | Detalhe | Rota |
| --- | --- | --- |
| Conta ou compra | à vista, parcelada ou assinatura | `/lancar/conta` |
| Entrada | salário, freela, reembolso | `/lancar/entrada` |
| Recebimento fixo | cliente que paga todo mês | `/lancar/recebimento` |
| Dívida sem data | vai abatendo quando puder | `/lancar/divida` |
| Cartão | novo cartão de crédito | `/lancar/cartao` |

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `aberto` | `boolean` | — |
| `onFechar` | `() => void` | — |

**Exemplo**

```tsx
const [aberto, setAberto] = useState(false)
<MenuLancar aberto={aberto} onFechar={() => setAberto(false)} />
```

Hoje só a `BarraNavegacao` usa. As rotas `/lancar/*` são registradas pelas
tasks de cada formulário (`/lancar/conta` e `/lancar/cartao` já existem); as
que ainda não existem caem no "qualquer caminho" de dentro de `ContasRoutes`
(`/resumo`), sem desmontar o `ContasProvider`.

**Nos protótipos**: `docs/prototipos/cadastro.html`, "1. Ao tocar no +".

### TransicaoDeTela

`src/shared/components/app-layout/transicao-de-tela.tsx`

Envolve o `Outlet` das telas das contas e anima a troca de rota (por caminho;
mudar só a busca `?x=` não anima):

1. O conteúdo que sai some em 0,2 s (`data-fase="saindo"`).
2. Só então a tela nova monta (`data-fase="entrando"`) e cada bloco dela com a
   classe `entra` sobe em sequência (fade + subida de 14 px em 0,4 s), com
   atraso de `--ordem` × 80 ms.
3. Com "reduzir movimento" troca direto, sem fase de saída nem animação
   (`data-fase="parada"`).
4. Navegação com `replace` não tem fase de saída: o redirecionamento
   (`<Navigate replace>`, ex.: caminho desconhecido → `/resumo`) e também
   qualquer `navigate(destino, { replace: true })` (ex.: voltar para a lista
   depois de salvar). A tela de destino entra direto, ainda com os blocos
   `entra` em sequência.
5. Toda troca de rota volta a página para o topo: suave, ou na hora com
   "reduzir movimento". Ao abrir o app não mexe na rolagem.

A pose da cena de ondas continua por conta de cada tela (`useCena`): ela muda
quando a tela nova monta.

**Props**: nenhuma (renderiza o `Outlet` da rota).

**Exemplo** — numa tela, marque os blocos que entram em sequência:

```tsx
export function CartoesPage() {
  useCena('topo')
  return (
    <main>
      <h1 className="entra" style={{ '--ordem': 0 } as CSSProperties}>Cartões</h1>
      <section className="entra" style={{ '--ordem': 1 } as CSSProperties}>…</section>
      <section className="entra" style={{ '--ordem': 2 } as CSSProperties}>…</section>
    </main>
  )
}
```

As animações (`tela-sai`, `tela-entra`) ficam em `src/index.css`.

**Nos protótipos**: regra geral "transições animadas entre telas" da spec
(`docs/superpowers/specs/2026-12-11-identidade-visual-design.md`); a subida em
sequência é a mesma das entradas de `convite.html` e `ajustes.html`.

### EstadoDasContas

`src/shared/components/app-layout/estado-das-contas.tsx`

Segura as telas das contas enquanto a planilha não está pronta:

- `status: 'loading'` → o carregamento da marca (`GlobalLoader`).
- `status: 'error'` → "Não deu para carregar as contas." e três botões, para
  nunca ser um beco sem saída: "Tentar de novo" (principal, `forte`; chama
  `useContas().recarregar()`), "Trocar de planilha" (branco; vai para
  `/planilha`) e "Sair da conta" (branco; `useSession().signOut()`).
- `status: 'ready'` → os filhos.

Uma recarga que falha com dados já na tela **não** cai aqui: o
`ContasProvider` mantém `status: 'ready'` e a tela continua. Só pode ser
montado dentro do `ContasProvider` e do router, com sessão.

**Props**

| Prop | Tipo | Padrão |
| --- | --- | --- |
| `children` | `ReactNode` | — |

**Exemplo**

```tsx
<ContasProvider>
  <EstadoDasContas>
    <MinhaTela />
  </EstadoDasContas>
</ContasProvider>
```

**Nos protótipos**: não ilustrado (só aparece no carregamento ou na falha da
leitura); os textos são os combinados no plano das telas das contas.
