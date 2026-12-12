import type {
  Cartao,
  Categoria,
  Conta,
  DadosContas,
  Empresa,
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
