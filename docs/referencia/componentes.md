# Componentes das telas de contas

Referência dos componentes compartilhados das telas das contas: para que cada
um serve, as props, um exemplo de uso e onde aparece nos protótipos.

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
caminho desconhecido vai para `/resumo`.

### BarraNavegacao

`src/shared/components/app-layout/barra-navegacao.tsx`

Barra fixa no rodapé com o recorte curvo no centro e o "+" redondo (cor
`onda-1`) encaixado nele. Resumo e Contas à esquerda, Cartões e Ajustes à
direita (ícones lucide, rótulo de 12 px, aba ativa na cor `forte`; as telas de
dentro de uma aba, como `/contas/:id`, também marcam a aba). Tocar no "+" abre
o `MenuLancar`; aberto, o "+" gira 45°, fica na cor `forte`, vira "Fechar"
(`aria-label`, `aria-expanded`) e fica por cima da folha, enquanto o resto da
barra some atrás do escurecido.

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
leva à sua tela e fecha a folha:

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
tasks de cada formulário; até lá, caem no fallback (`/resumo`).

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
- `status: 'error'` → "Não deu para carregar as contas." e o botão "Tentar de
  novo", que chama `useContas().recarregar()`.
- `status: 'ready'` → os filhos.

Uma recarga que falha com dados já na tela **não** cai aqui: o
`ContasProvider` mantém `status: 'ready'` e a tela continua. Só pode ser
montado dentro do `ContasProvider`.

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
