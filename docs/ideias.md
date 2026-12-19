# Ideias para depois

Coisas que surgiram nas conversas e ficam para quando as telas das contas estiverem
prontas. Antes de construir qualquer uma: prototipar a tela e aprovar, como nas outras.

## Cobrança com Pix (Lucas, 2026-12-19)

Gerar um cartão em imagem para mandar no WhatsApp cobrando uma pessoa (ex.: a mãe da
Yasmin), com o código Pix de quem recebe.

- A pessoa abre a conta de quem deve, escolhe os itens (parcelas com data, empréstimos
  sem data) e o app soma o total.
- O cartão tem a lista escolhida (data e valor), o total, o **QR Code Pix com o valor** e o
  "Pix copia e cola" embaixo, nas cores do tema de quem gera.
- Botão **Compartilhar** abre a folha do sistema com a imagem (Web Share API com arquivo),
  pronto para o WhatsApp.
- **Como gerar o Pix**: Pix estático no padrão BR Code do Banco Central (campos
  número + tamanho + conteúdo: 00 versão, 26 `br.gov.bcb.pix` + chave, 52 `0000`, 53
  `986`, 54 valor, 58 `BR`, 59 nome, 60 cidade, 62 identificador, 63 CRC16). Tudo no
  celular, sem banco nem servidor; QR desenhado com uma biblioteca grátis.
- **Chave Pix** de cada pessoa guardada na planilha; recomendar chave aleatória ou e-mail
  (não CPF), porque o cartão circula.
- **Testes**: comparar com os exemplos oficiais do manual do BR Code e ler o QR gerado de
  volta; teste real escaneando no app do banco (sem confirmar).
- **Limite**: Pix estático não avisa que foi pago — a confirmação continua sendo o
  "Recebi de volta".

## Outras ideias

- **Contador no ícone do app** com as contas vencendo hoje ou vencidas (Badging API no app
  instalado).
- **Orçamento por categoria** (ex.: Mercado R$ 1.500/mês) com barra e aviso ao passar.
- **Foto do comprovante ou do boleto** guardada numa pasta do Junto$ no Drive (o escopo
  `drive.file` já permite).
- **Ler o código de barras do boleto** com a câmera para preencher valor e vencimento.
- **Importar a fatura do banco** (CSV/OFX) e escolher quais compras lançar.
- **Lançamento rápido**: atalho no ícone do app que abre direto "Nova conta".
- **Caixinhas**: objetivos de economia com meta e prazo.
- **Relatório do ano** para baixar: gastos por categoria, juros pagos, notas e impostos da
  empresa (ajuda na DASN e no Imposto de Renda).
- **Histórico de quem mudou o quê** (a planilha já guarda quem criou cada registro).
- **Abrir rápido e funcionar sem internet**: cópia dos dados no celular e fila de
  gravações para quando a internet voltar (resolve o desempenho com muitos anos de
  histórico).
- **Domínio próprio** (ex.: `.com.br` ou `.app.br`, uns R$ 40/ano no registro.br): exige
  cadastrar o endereço novo no Google Cloud, mudar a base do app de `/juntos/` para a raiz
  e reinstalar o app no celular.
