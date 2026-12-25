# Pendências do motor das contas (para o plano das telas)

Itens pequenos que as revisões do motor deixaram para depois. Nenhum perde dado; a maioria
só aparece com edição manual da planilha ou é decisão de tela.

## Telas e ações

- ~~Apagar direto a compra "(pago com cartão)" deixa o pagamento original apontando para ela:
  a parcela original fica "paga via cartão" valendo 0 e o gasto some. Bloquear esse apagar
  ou apagar junto o pagamento de origem.~~ (resolvido: `apagarConta` recusa e pede para
  desmarcar o pagamento, que apaga a compra junto)
- ~~`validarMovimento` não confere `parcelas` (inteiro ≥ 1) nem `primeiroVencimento` no
  empréstimo parcelado.~~ (resolvido em `validacoes.ts`)
- ~~`validarConta` exige `parcelas`; uma linha de assinatura editada à mão com a célula vazia
  não pode mais ser editada até preencher.~~ (resolvido nas telas, Task 5: a assinatura
  aceita `parcelas` ausente)
- ~~`FaturaDoMes.porDono` deixa de fora o emprestado entre o casal, enquanto o resumo atribui
  a quem pegou emprestado: a tela da fatura deve usar a mesma regra do resumo.~~ (resolvido
  na tela de Cartões)
- ~~`limiteDoCartao` ignora o item de ajuste ("Outros"/"Juros") de fatura não paga.~~
  (resolvido na tela de Cartões)
- Estorno grande deixa "saiu" e categoria negativos numa visão: decidir como mostrar.
- `Pagamento` com alvo `recebimento` não é usado ("Recebi" cria `Entrada`).
- Ajuste do tipo juros usa a categoria fixa "Outros" (não existe categoria fixa "Juros").
- ~~Empréstimo `sentido: 'devem'` fora de cartão sai do caixa; a spec diz que esse cadastro
  "não entra agora" — a tela decide se oferece.~~ (decidido: a tela "Nova dívida" oferece
  os dois sentidos)

## Planilha

- Aba renomeada ou apagada à mão numa planilha já v2 não se repara sozinha (erro até
  restaurar).
- Migração simultânea pelos dois pode duplicar as categorias padrão.
- Cabeçalho duplicado, coluna sem cabeçalho ou aba com nome em outra caixa (só com edição
  manual).
- Centavos não são conferidos como inteiro na leitura.
- ~~`select` de planilha sem controle de pedido: troca rápida A→B pode terminar com A ativa
  (corrigir junto com a tela de troca de planilha).~~ (resolvido: `select` usa o mesmo id de
  pedido do `load`)
- `create` reaproveita a primeira planilha própria encontrada, não a lembrada.
- Ordenar a planilha à mão no instante de uma gravação pode levar a atualização para a
  linha errada; `sheetId` velho (aba recriada) dá um erro antes de se acertar.

## Testes

- ~~`dividirEmParcelas` com n = 1 e n > total; `formatarReais(0)` e valores grandes.~~
  (testes adicionados no acabamento das telas)
- `dividirEmParcelas` com n ≤ 0 (hoje devolve lista vazia ou lança; quem chama já valida
  parcelas ≥ 1).
- Helper de teste com `diaFechamento = 1` geraria dia "00" (fora das configurações testadas).

## Telas (deixado para depois na v0.1.0)

- Visual nos 7 temas a 360 px e 1280 px só conferido por testes e busca no código: falta
  olhar no aparelho.
- Uma pessoa não vê o próprio cartão na visão dela quando a parte dela na fatura é zero
  (todas as compras emprestadas).
- Na pergunta do escopo de um recebimento num mês que "não vem", a linha "Valor: R$ 0,00 →
  R$ X" aparece também para "Todos"/"Próximos", que não trazem o mês de volta.
- Editar conta: digitar de novo a data de compra da regra não desfaz uma exceção de fatura;
  "Só este mês" com valor igual ao total da série é ignorado.
- Cabeçalho da tela de dívidas e funções `ordem()` ainda repetidos entre telas.
- `ParaSalvar` com `escopo`/`indice` opcionais antes de `agora` nos comandos de conta.
- Tema escolhido (`escolhido`) nunca volta a acompanhar a planilha depois de salvo.
