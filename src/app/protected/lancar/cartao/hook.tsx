import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useVoltar } from '@/app/protected/lancar/campos'
import type { OpcaoPilula } from '@/shared/components/contas/pilulas'
import type { ParaSalvar } from '@/shared/domain/contas/comandos'
import type { Cartao, Centavos } from '@/shared/domain/contas/types'
import { validarCartao } from '@/shared/domain/contas/validacoes'
import { useAcao } from '@/shared/hooks/use-acao'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import { usePessoasDoCasal } from '@/shared/hooks/use-pessoas-do-casal'
import { useSession } from '@/shared/hooks/use-session'

export type CorDoCartao = { cor: string; nome: string }

// Cores do cartão (`docs/prototipos/cadastro.html`, "3. Novo cartão"). Não
// são cores do tema: é um dado do cartão (gravado na planilha), para cada
// cartão ser reconhecido pela cor do plástico em qualquer tema.
export const CORES_DO_CARTAO: CorDoCartao[] = [
  { cor: '#8A3FFC', nome: 'Roxo' },
  { cor: '#F28C28', nome: 'Laranja' },
  { cor: '#2E3A59', nome: 'Marinho' },
  { cor: '#3B8C6E', nome: 'Verde' },
  { cor: '#E5604D', nome: 'Coral' },
  { cor: '#6B7287', nome: 'Cinza' },
]

function diaDoTexto(texto: string): number {
  return texto.trim() === '' ? Number.NaN : Number(texto)
}

export function useLancarCartaoPage() {
  useCena('topo')

  const { dados, acoes } = useContas()
  const { user } = useSession()
  const casal = usePessoasDoCasal(dados)
  const [params] = useSearchParams()
  const voltar = useVoltar('/cartoes')

  const editarId = params.get('editar')
  const existente = editarId
    ? dados?.cartoes.find((c) => c.id === editarId && !c.apagadoEm)
    : undefined
  const naoEncontrado = editarId !== null && !existente

  const [apelido, setApelido] = useState(existente?.apelido ?? '')
  const [cor, setCor] = useState(existente?.cor ?? CORES_DO_CARTAO[0].cor)
  const [dono, setDono] = useState(existente?.dono ?? user?.email ?? '')
  const [fechaTexto, setFechaTexto] = useState(existente ? String(existente.diaFechamento) : '')
  const [venceTexto, setVenceTexto] = useState(existente ? String(existente.diaVencimento) : '')
  const [limite, setLimite] = useState<Centavos | null>(existente?.limite ?? null)
  const [final4, setFinal4Bruto] = useState(existente?.final4 ?? '')
  const [faltando, setFaltando] = useState<string | null>(null)

  const cores = CORES_DO_CARTAO.some((c) => c.cor.toLowerCase() === cor.toLowerCase())
    ? CORES_DO_CARTAO
    : [{ cor, nome: 'Cor atual' }, ...CORES_DO_CARTAO]

  const opcoesDono: OpcaoPilula<string>[] = casal.map((m) => ({ valor: m.email, rotulo: m.nome }))
  const nomeDoDono = casal.find((m) => m.email === dono)?.nome ?? ''

  const salvar = useAcao(async (cartao: ParaSalvar<Cartao>) => {
    validarCartao(cartao)
    await acoes.salvarCartao(cartao)
  })

  function oQueFalta(): string | null {
    if (apelido.trim() === '') return 'Preencha o apelido.'
    if (limite === null) return 'Preencha o limite.'
    if (final4 !== '' && final4.length !== 4) return 'Os últimos números são 4 dígitos.'
    return null
  }

  function montar(): ParaSalvar<Cartao> {
    const cartao: ParaSalvar<Cartao> = {
      ...(existente ?? {}),
      apelido: apelido.trim(),
      cor,
      dono,
      diaFechamento: diaDoTexto(fechaTexto),
      diaVencimento: diaDoTexto(venceTexto),
      limite: limite ?? 0,
    }
    if (final4) cartao.final4 = final4
    else delete cartao.final4
    return cartao
  }

  async function tocarSalvar() {
    const falta = oQueFalta()
    setFaltando(falta)
    salvar.limpar()
    if (falta) return
    if (await salvar.executar(montar())) voltar()
  }

  return {
    titulo: existente ? 'Editar cartão' : 'Novo cartão',
    naoEncontrado,
    voltar,
    apelido,
    setApelido,
    cor,
    setCor,
    cores,
    dono,
    setDono,
    opcoesDono,
    nomeDoDono,
    fechaTexto,
    setFechaTexto,
    venceTexto,
    setVenceTexto,
    limite,
    setLimite,
    final4,
    // Só dígitos, no máximo 4 (nunca o número inteiro do cartão).
    setFinal4: (texto: string) => setFinal4Bruto(texto.replace(/\D/g, '').slice(0, 4)),
    salvando: salvar.ocupado,
    erro: faltando ?? salvar.erro,
    tocarSalvar,
  }
}
