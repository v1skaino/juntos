// Tipos do domínio "motor das contas". Ver
// docs/superpowers/specs/2026-12-11-contas-design.md para as regras.

export type Centavos = number
export type Mes = string
export type Data = string
export type Dono = string /* e-mail */ | 'junto'

// Campos comuns a todo item cadastrado na planilha (menos `Config`): id
// gerado no app, data de criação e quem criou; exclusão é marcação
// (`apagadoEm`), nunca remoção da linha.
export type Registro = {
  id: string
  criadoEm: string
  criadoPor: string
  apagadoEm?: string
}

export type Config = {
  saldoInicial: Centavos
  dataInicio: Data
}

// Pessoa de fora (sem acesso ao app); as do casal são identificadas pelo
// e-mail.
export type Pessoa = Registro & {
  nome: string
  arquivadaEm?: Data
}

export type Categoria = Registro & {
  nome: string
  tipo: 'gasto' | 'entrada'
  escondida: boolean
  fixa?: 'emprestado' | 'dividas' | 'impostos' | 'outros'
}

export type Cartao = Registro & {
  apelido: string
  cor: string
  final4?: string
  dono: string
  diaFechamento: number
  diaVencimento: number
  limite: Centavos
  arquivadoEm?: Data
}

export type Conta = Registro & {
  descricao: string
  tipo: 'avista' | 'parcelada' | 'assinatura'
  valorTotal: Centavos
  parcelas: number
  valoresParcelas?: Centavos[]
  jaPagas: number
  /** Data da compra (com cartão) ou do 1º vencimento (sem cartão). */
  data: Data
  /**
   * Dia do vencimento da série sem cartão (padrão: o dia de `data`). Guarda
   * o dia original quando `data` foi ajustada ao fim do mês (ex.: 31 → 30).
   */
  dia?: number
  cartaoId?: string
  dono: Dono
  categoriaId: string
  /** Pessoa (id de `Pessoa`) ou e-mail do casal para quem foi emprestado. */
  emprestadoPara?: string
  /** Fim da regra: mês do cancelamento ou da divisão "esta e as próximas". */
  ateMes?: Mes
  origemId?: string
  empresaId?: string
  ehAjuste?: 'outros' | 'juros'
}

export type ExcecaoParcela = Registro & {
  contaId: string
  indice: number
  valor?: Centavos
  vencimento?: Data
  mesFatura?: Mes
  removida?: boolean
}

export type Pagamento = Registro & {
  alvo:
    | { tipo: 'parcela'; contaId: string; indice: number }
    | { tipo: 'fatura'; cartaoId: string; mes: Mes }
    | { tipo: 'recebimento'; recebimentoId: string; mes: Mes }
  valor: Centavos
  data: Data
  quem: string
  viaCartaoContaId?: string
  jurosMarcados?: Centavos
}

export type AjusteFatura = Registro & {
  cartaoId: string
  mes: Mes
  valorBanco: Centavos
  tipo: 'outros' | 'juros'
}

export type Entrada = Registro & {
  descricao: string
  valor: Centavos
  data: Data
  dono: Dono
  categoriaId: string
  empresaId?: string
  numeroNota?: string
  recebimentoId?: string
  mesRecebimento?: Mes
}

export type Recebimento = Registro & {
  descricao: string
  valor: Centavos
  dia: number
  dono: Dono
  categoriaId: string
  empresaId?: string
  desdeMes: Mes
  /** Legado: tratado como uma pausa sem fim. Prefira `pausas`. */
  pausadoDesde?: Mes
  /** Pausas: meses `desde` ≤ m < `ate` (sem `ate` = ainda pausado). */
  pausas?: { desde: Mes; ate?: Mes }[]
  encerradoDesde?: Mes
  /** Valor só de um mês ("Só este mês"); vale o último de cada mês. */
  valoresPorMes?: { mes: Mes; valor: Centavos }[]
  /** Regra de onde esta saiu ("Este e os próximos"): liga a cadeia. */
  origemId?: string
}

export type MovimentoDivida = Registro & {
  /** Id de `Pessoa` ou e-mail do casal. */
  pessoaId: string
  sentido: 'devemos' | 'devem'
  tipo: 'emprestimo' | 'abatimento'
  valor: Centavos
  data: Data
  descricao: string
  /** E-mail de quem do casal deve/recebe. */
  credor: string
  /** Empréstimo parcelado combinado. */
  parcelas?: number
  primeiroVencimento?: Data
  alocacao?: {
    semData: Centavos
    comData: { contaId: string; indice: number; valor: Centavos }[]
  }
}

export type Empresa = Registro & {
  nome: string
  dono: string
  cnpj?: string
  dasValor: Centavos
  dasDia: number
  dasDesde: Mes
  /** Mudanças de valor do DAS a partir de um mês (vale a última com `desdeMes` ≤ mês). */
  historicoDas?: { desdeMes: Mes; valor: Centavos }[]
  limiteAnual?: Centavos
}

export type EntregaDasn = Registro & {
  empresaId: string
  ano: number
  entregueEm: Data
}

export type Tema = 'coral' | 'petroleo' | 'floresta' | 'ameixa' | 'grafite' | 'indigo' | 'agua'

// Preferência de cada pessoa do casal (hoje só o tema); sem linha para o
// e-mail, vale o padrão `coral` (ver `temaDe`).
export type Preferencia = Registro & {
  email: string
  tema: Tema
}

// Itens com `apagadoEm` são ignorados por todas as funções do domínio.
export type DadosContas = {
  config: Config
  pessoas: Pessoa[]
  categorias: Categoria[]
  cartoes: Cartao[]
  contas: Conta[]
  excecoes: ExcecaoParcela[]
  pagamentos: Pagamento[]
  ajustesFatura: AjusteFatura[]
  entradas: Entrada[]
  recebimentos: Recebimento[]
  movimentosDivida: MovimentoDivida[]
  empresas: Empresa[]
  entregasDasn: EntregaDasn[]
  preferencias: Preferencia[]
}
