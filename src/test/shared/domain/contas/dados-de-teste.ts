import type {
  AjusteFatura,
  Cartao,
  Categoria,
  Conta,
  DadosContas,
  Empresa,
  Entrada,
  ExcecaoParcela,
  Pagamento,
  MovimentoDivida,
  Pessoa,
  Recebimento,
} from '@/shared/domain/contas/types'

// Fábricas de dados para os testes do motor das contas.

const registro = { criadoEm: '2026-12-01', criadoPor: 'lucas@x.com' }

export function dadosVazios(mudancas: Partial<DadosContas> = {}): DadosContas {
  return {
    config: { saldoInicial: 0, dataInicio: '2026-12-01' },
    pessoas: [],
    categorias: [],
    cartoes: [],
    contas: [],
    excecoes: [],
    pagamentos: [],
    ajustesFatura: [],
    entradas: [],
    recebimentos: [],
    movimentosDivida: [],
    empresas: [],
    entregasDasn: [],
    preferencias: [],
    ...mudancas,
  }
}

export function umCartao(mudancas: Partial<Cartao> = {}): Cartao {
  return {
    id: 'cartao-1',
    ...registro,
    apelido: 'Roxinho',
    cor: '#7c3aed',
    dono: 'lucas@x.com',
    diaFechamento: 3,
    diaVencimento: 10,
    limite: 500000,
    ...mudancas,
  }
}

export function umaConta(mudancas: Partial<Conta> = {}): Conta {
  return {
    id: 'conta-1',
    ...registro,
    descricao: 'Geladeira',
    tipo: 'avista',
    valorTotal: 10000,
    parcelas: 1,
    jaPagas: 0,
    data: '2026-12-11',
    dono: 'junto',
    categoriaId: 'cat-casa',
    ...mudancas,
  }
}

export function umaCategoria(mudancas: Partial<Categoria> = {}): Categoria {
  return {
    id: 'cat-casa',
    ...registro,
    nome: 'Casa',
    tipo: 'gasto',
    escondida: false,
    ...mudancas,
  }
}

export function umaEmpresa(mudancas: Partial<Empresa> = {}): Empresa {
  return {
    id: 'emp-1',
    ...registro,
    nome: 'Lucas Dev',
    dono: 'lucas@x.com',
    dasValor: 7690,
    dasDia: 20,
    dasDesde: '2026-12',
    ...mudancas,
  }
}

export function umRecebimento(mudancas: Partial<Recebimento> = {}): Recebimento {
  return {
    id: 'rec-1',
    ...registro,
    descricao: 'Cliente X',
    valor: 150000,
    dia: 5,
    dono: 'lucas@x.com',
    categoriaId: 'cat-salario',
    desdeMes: '2026-12',
    ...mudancas,
  }
}

export function umaEntrada(mudancas: Partial<Entrada> = {}): Entrada {
  return {
    id: 'entrada-1',
    ...registro,
    descricao: 'Nota cliente',
    valor: 100000,
    data: '2026-12-10',
    dono: 'lucas@x.com',
    categoriaId: 'cat-vendas',
    ...mudancas,
  }
}

export function umaPessoa(mudancas: Partial<Pessoa> = {}): Pessoa {
  return {
    id: 'pessoa-1',
    ...registro,
    nome: 'Mãe',
    ...mudancas,
  }
}

export function umAjusteFatura(mudancas: Partial<AjusteFatura> = {}): AjusteFatura {
  return {
    id: 'ajuste-1',
    ...registro,
    cartaoId: 'cartao-1',
    mes: '2026-12',
    valorBanco: 900000,
    tipo: 'outros',
    ...mudancas,
  }
}

export function umPagamento(mudancas: Partial<Pagamento> = {}): Pagamento {
  return {
    id: 'pag-1',
    ...registro,
    alvo: { tipo: 'parcela', contaId: 'conta-1', indice: 1 },
    valor: 10000,
    data: '2026-12-11',
    quem: 'lucas@x.com',
    ...mudancas,
  }
}

export function umPagamentoDeFatura(mudancas: Partial<Pagamento> = {}): Pagamento {
  return {
    id: 'pagamento-1',
    ...registro,
    alvo: { tipo: 'fatura', cartaoId: 'cartao-1', mes: '2026-12' },
    valor: 0,
    data: '2026-12-05',
    quem: 'lucas@x.com',
    ...mudancas,
  }
}

export function umMovimentoDivida(mudancas: Partial<MovimentoDivida> = {}): MovimentoDivida {
  return {
    id: 'movimento-1',
    ...registro,
    pessoaId: 'pessoa-1',
    sentido: 'devem',
    tipo: 'emprestimo',
    valor: 10000,
    data: '2026-12-05',
    descricao: 'Dinheiro emprestado',
    credor: 'lucas@x.com',
    ...mudancas,
  }
}

export function umaExcecao(mudancas: Partial<ExcecaoParcela> = {}): ExcecaoParcela {
  return {
    id: 'excecao-1',
    ...registro,
    contaId: 'conta-1',
    indice: 1,
    ...mudancas,
  }
}
