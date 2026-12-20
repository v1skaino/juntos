// Comandos das contas: as regras de cada ação de escrita, puras. O provider
// só executa o que eles devolvem (fila, otimista, gravação atômica,
// desfazer).

export type { EscolhaDevolucao } from '@/shared/domain/contas/pessoas'
export type { OpcoesPagarComCartao } from '@/shared/domain/contas/pagamentos'
export { salvarCartao } from './cartao'
export { salvarConfig, salvarCategoria, salvarPessoa, salvarTema } from './cadastros'
export {
  ativo,
  lista,
  MENSAGEM_JA_PAGA,
  PLANO_VAZIO,
  type AbaDeRegistros,
  type ParaSalvar,
  type ResultadoComando,
} from './comum'
export { apagarConta, salvarConta } from './conta'
export { contaDaDevolucao, devolucao, salvarMovimentoDivida, type ContaDaDevolucao } from './divida'
export { marcarDasn, salvarEmpresa } from './empresa'
export {
  pausarRecebimento,
  receber,
  retomarRecebimento,
  salvarEntrada,
  salvarRecebimento,
} from './entrada'
export { ajustarFatura, pagarFatura } from './fatura'
export { desmarcarPagamento, pagarComCartao, pagarParcela } from './pagamento'
