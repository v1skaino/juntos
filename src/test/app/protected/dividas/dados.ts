import type { DadosContas } from '@/shared/domain/contas/types'
import {
  umaConta,
  umaPessoa,
  umCartao,
  umMovimentoDivida,
} from '@/test/shared/domain/contas/dados-de-teste'

// Dívidas de exemplo das telas (hoje = 05/12/2026):
// - Pai: vocês (Lucas) devem 15.000, abateram 100 (05/10) e 200 (02/12).
// - Mãe da Yasmin deve pra Yasmin: Geladeira 3.000 em 10x no Inter dela
//   (1ª na fatura de 10/dez) + Farmácia 230 sem data.
// - Lucas deve 120 pra Yasmin (entre o casal).
// - Caixa: quitada em agosto.
export const HOJE = new Date(2026, 11, 5, 10, 0, 0)

export const pai = umaPessoa({ id: 'p-pai', nome: 'Pai' })
export const mae = umaPessoa({ id: 'p-mae', nome: 'Mãe da Yasmin' })
export const caixa = umaPessoa({ id: 'p-caixa', nome: 'Caixa' })

export const inter = umCartao({
  id: 'c-inter',
  apelido: 'Inter',
  dono: 'yasmin@x.com',
  diaFechamento: 3,
  diaVencimento: 10,
})

export const geladeira = umaConta({
  id: 'geladeira',
  descricao: 'Geladeira',
  tipo: 'parcelada',
  valorTotal: 300000,
  parcelas: 10,
  jaPagas: 0,
  data: '2026-11-28',
  cartaoId: 'c-inter',
  dono: 'yasmin@x.com',
  emprestadoPara: 'p-mae',
})

export const CHAVE_PAI = encodeURIComponent('p-pai:devemos:lucas@x.com')
export const CHAVE_MAE = encodeURIComponent('p-mae:devem:yasmin@x.com')

export function dadosDasDividas(): Partial<DadosContas> {
  return {
    config: { saldoInicial: 0, dataInicio: '2026-12-01' },
    pessoas: [pai, mae, caixa],
    cartoes: [inter],
    contas: [geladeira],
    movimentosDivida: [
      umMovimentoDivida({
        id: 'pai-1',
        pessoaId: 'p-pai',
        sentido: 'devemos',
        valor: 1500000,
        data: '2026-09-15',
        descricao: 'Entrada do carro',
        credor: 'lucas@x.com',
      }),
      umMovimentoDivida({
        id: 'pai-abate-1',
        pessoaId: 'p-pai',
        sentido: 'devemos',
        tipo: 'abatimento',
        valor: 10000,
        data: '2026-10-05',
        descricao: 'Devolução',
        credor: 'lucas@x.com',
        alocacao: { semData: 10000, comData: [] },
      }),
      umMovimentoDivida({
        id: 'pai-abate-2',
        pessoaId: 'p-pai',
        sentido: 'devemos',
        tipo: 'abatimento',
        valor: 20000,
        data: '2026-12-02',
        descricao: 'Devolução',
        credor: 'lucas@x.com',
        alocacao: { semData: 20000, comData: [] },
      }),
      umMovimentoDivida({
        id: 'mae-farmacia',
        pessoaId: 'p-mae',
        sentido: 'devem',
        valor: 23000,
        data: '2026-11-28',
        descricao: 'Farmácia',
        credor: 'yasmin@x.com',
      }),
      umMovimentoDivida({
        id: 'lucas-yasmin',
        pessoaId: 'lucas@x.com',
        sentido: 'devem',
        valor: 12000,
        data: '2026-12-01',
        descricao: 'Mercado',
        credor: 'yasmin@x.com',
      }),
      umMovimentoDivida({
        id: 'caixa-1',
        pessoaId: 'p-caixa',
        sentido: 'devemos',
        valor: 50000,
        data: '2026-03-01',
        descricao: 'Empréstimo',
        credor: 'lucas@x.com',
      }),
      umMovimentoDivida({
        id: 'caixa-abate',
        pessoaId: 'p-caixa',
        sentido: 'devemos',
        tipo: 'abatimento',
        valor: 50000,
        data: '2026-08-10',
        descricao: 'Devolução',
        credor: 'lucas@x.com',
        alocacao: { semData: 50000, comData: [] },
      }),
    ],
  }
}
