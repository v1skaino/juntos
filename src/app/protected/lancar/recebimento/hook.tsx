import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useOpcoesDaEntrada, type OpcoesDaEntrada } from '@/app/protected/lancar/entrada/opcoes'
import { useAvisoDesfazer } from '@/shared/components/contas/aviso-desfazer'
import type { ParaSalvar } from '@/shared/domain/contas/comandos'
import { mesDe } from '@/shared/domain/contas/datas'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import type { EscopoEdicao } from '@/shared/domain/contas/editar-regra'
import { naoVemNoMes, pausadoNoMes, valorDoRecebimento } from '@/shared/domain/contas/ocorrencias'
import type { Centavos, DadosContas, Mes, Recebimento } from '@/shared/domain/contas/types'
import { useAcao, type ResultadoAcao } from '@/shared/hooks/use-acao'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import { hojeLocal } from '@/shared/utils/hoje-local'
import { useVoltar } from '@/shared/hooks/use-voltar'

const LISTA = '/contas?aba=entradas'

function mesValido(valor: string | null, padrao: Mes): Mes {
  return valor && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor) ? valor : padrao
}

function diaValido(texto: string): number | null {
  const dia = Number(texto)
  return Number.isInteger(dia) && dia >= 1 && dia <= 31 ? dia : null
}

// O que mudou, para mostrar na pergunta do escopo.
function resumoDasMudancas(
  antes: Recebimento,
  depois: Recebimento,
  opcoes: OpcoesDaEntrada,
  dados: DadosContas | null,
): string[] {
  const nomeCategoria = (id: string) => dados?.categorias.find((c) => c.id === id)?.nome ?? id
  const nomeEmpresa = (id?: string) =>
    id ? (dados?.empresas.find((e) => e.id === id)?.nome ?? id) : 'sem nota'
  const mudancas: string[] = []
  if (antes.valor !== depois.valor) {
    mudancas.push(`Valor: ${formatarReais(antes.valor)} → ${formatarReais(depois.valor)}`)
  }
  if (antes.dia !== depois.dia) mudancas.push(`Dia: ${antes.dia} → ${depois.dia}`)
  if (antes.descricao !== depois.descricao) {
    mudancas.push(`Descrição: ${antes.descricao} → ${depois.descricao}`)
  }
  if (antes.dono !== depois.dono) {
    mudancas.push(
      `De quem é: ${opcoes.rotuloDoDono(antes.dono)} → ${opcoes.rotuloDoDono(depois.dono)}`,
    )
  }
  if (antes.categoriaId !== depois.categoriaId) {
    mudancas.push(
      `Categoria: ${nomeCategoria(antes.categoriaId)} → ${nomeCategoria(depois.categoriaId)}`,
    )
  }
  if (antes.empresaId !== depois.empresaId) {
    mudancas.push(`Nota fiscal: ${nomeEmpresa(antes.empresaId)} → ${nomeEmpresa(depois.empresaId)}`)
  }
  return mudancas
}

type Pergunta =
  { tipo: 'editar'; mudancas: string[]; recebimento: Recebimento } | { tipo: 'apagar' }

type UseLancarRecebimento = {
  titulo: string
  naoEncontrado: boolean
  saindo: boolean
  original: Recebimento | null
  /** Mês aberto na tela (`?mes=`, padrão o de hoje): onde o novo começa e de onde a edição vale. */
  mes: Mes
  pausado: boolean
  /** O mês aberto "não vem" ("Só este mês" apagado): o valor abre com o da regra. */
  naoVem: boolean
  opcoes: OpcoesDaEntrada
  valor: Centavos | null
  setValor(v: Centavos | null): void
  descricao: string
  setDescricao(v: string): void
  diaTexto: string
  setDiaTexto(v: string): void
  dono: string
  setDono(v: string): void
  categoriaId: string | null
  setCategoriaId(v: string): void
  comNota: boolean
  setComNota(v: boolean): void
  empresaId: string | null
  setEmpresaId(v: string): void
  podeSalvar: boolean
  /** Edição esperando o escopo, ou apagar esperando o escopo. */
  pergunta: Pergunta | null
  cancelarPergunta(): void
  /** Novo: salva. Edição com mudança: pergunta o escopo. */
  pedirSalvar(): void
  pedirApagar(): void
  escolherEscopo(escopo: EscopoEdicao): void
  salvar: ResultadoAcao<[Recebimento | ParaSalvar<Recebimento>, EscopoEdicao?]>
  apagar: ResultadoAcao<[EscopoEdicao]>
  pausar: ResultadoAcao<[]>
  voltar(): void
}

// Novo recebimento fixo (`/lancar/recebimento`) ou edição
// (`?editar={id}&mes={YYYY-MM}`): descrição, valor, dia do mês, dono,
// categoria e empresa opcional. Editar (ou apagar) pergunta o escopo depois
// do Salvar, a partir do mês aberto; "Pausar" / "Retomar" valem a partir
// desse mês.
export function useLancarRecebimento(): UseLancarRecebimento {
  useCena('topo')

  const navigate = useNavigate()
  const [busca] = useSearchParams()
  const { dados, acoes } = useContas()
  const { avisarExclusao } = useAvisoDesfazer()
  const hoje = hojeLocal()
  const mes = mesValido(busca.get('mes'), mesDe(hoje))

  const editarId = busca.get('editar')
  const original = editarId
    ? (dados?.recebimentos.find((r) => r.id === editarId && !r.apagadoEm) ?? null)
    : null

  const opcoes = useOpcoesDaEntrada(dados, original ?? {})
  // A edição parte do valor do mês aberto (o ajuste "Só este mês", se houver).
  // No mês que "não vem" (ajuste de R$ 0), abre com o valor da regra: salvar
  // em "Só este mês" traz o mês de volta.
  const valorDoMes = original ? valorDoRecebimento(original, mes) : null
  const naoVem = original ? naoVemNoMes(original, mes) : false
  const [valor, setValor] = useState<Centavos | null>(
    naoVem && original ? original.valor : valorDoMes,
  )
  const [descricao, setDescricao] = useState(original?.descricao ?? '')
  const [diaTexto, setDiaTexto] = useState(original ? String(original.dia) : '')
  const [dono, setDono] = useState(original?.dono ?? opcoes.eu)
  const [categoriaId, setCategoriaId] = useState<string | null>(
    original?.categoriaId ?? opcoes.categorias[0]?.valor ?? null,
  )
  const [comNota, setComNotaBruto] = useState(!!original?.empresaId)
  const [empresaId, setEmpresaId] = useState<string | null>(original?.empresaId ?? null)
  const [pergunta, setPergunta] = useState<Pergunta | null>(null)
  const [saindo, setSaindo] = useState(false)

  function setComNota(ligado: boolean) {
    setComNotaBruto(ligado)
    if (ligado && !empresaId && opcoes.empresas.length === 1) {
      setEmpresaId(opcoes.empresas[0].valor)
    }
  }

  const voltar = useVoltar(LISTA)
  const irParaLista = () => navigate(`${LISTA}&mes=${mes}`, { replace: true })

  const dia = diaValido(diaTexto)
  const podeSalvar =
    valor !== null &&
    valor > 0 &&
    descricao.trim() !== '' &&
    dia !== null &&
    categoriaId !== null &&
    (!comNota || empresaId !== null)

  function montar(): ParaSalvar<Recebimento> | null {
    if (!podeSalvar || valor === null || dia === null || categoriaId === null) return null
    const recebimento: ParaSalvar<Recebimento> = {
      ...(original ?? { desdeMes: mes }),
      descricao: descricao.trim(),
      valor,
      dia,
      dono,
      categoriaId,
    }
    delete recebimento.empresaId
    if (comNota && empresaId) recebimento.empresaId = empresaId
    return recebimento
  }

  const salvar = useAcao(
    async (recebimento: Recebimento | ParaSalvar<Recebimento>, escopo?: EscopoEdicao) => {
      await acoes.salvarRecebimento(recebimento, escopo, escopo ? mes : undefined)
      irParaLista()
    },
  )

  const apagar = useAcao(async (escopo: EscopoEdicao) => {
    if (!original) return
    setSaindo(true)
    try {
      await acoes.salvarRecebimento({ ...original, apagadoEm: hoje }, escopo, mes)
    } catch (erro) {
      setSaindo(false)
      throw erro
    }
    avisarExclusao('Recebimento apagado')
    irParaLista()
  })

  const pausado = original ? pausadoNoMes(original, mes) : false
  const pausar = useAcao(async () => {
    if (!original) return
    if (pausado) await acoes.retomarRecebimento(original.id, mes)
    else await acoes.pausarRecebimento(original.id, mes)
    irParaLista()
  })

  function pedirSalvar() {
    const recebimento = montar()
    if (!recebimento) return
    if (!original) {
      void salvar.executar(recebimento)
      return
    }
    const depois = recebimento as Recebimento
    const antes = { ...original, valor: valorDoMes ?? original.valor }
    const mudancas = resumoDasMudancas(antes, depois, opcoes, dados)
    if (mudancas.length === 0) {
      irParaLista()
      return
    }
    setPergunta({ tipo: 'editar', mudancas, recebimento: depois })
  }

  function escolherEscopo(escopo: EscopoEdicao) {
    const atual = pergunta
    setPergunta(null)
    if (!atual) return
    if (atual.tipo === 'editar') {
      // Sem mexer no valor, "Este e os próximos"/"Todos" mantêm o da regra
      // (o valor do mês pode ser só um ajuste dele).
      const manteveValor = atual.recebimento.valor === valorDoMes
      const recebimento =
        manteveValor && escopo !== 'este' && original
          ? { ...atual.recebimento, valor: original.valor }
          : atual.recebimento
      void salvar.executar(recebimento, escopo)
    } else void apagar.executar(escopo)
  }

  return {
    titulo: original ? 'Editar recebimento' : 'Recebimento fixo',
    naoEncontrado: editarId !== null && !original && !saindo,
    saindo,
    original,
    mes,
    pausado,
    naoVem,
    opcoes,
    valor,
    setValor,
    descricao,
    setDescricao,
    diaTexto,
    setDiaTexto,
    dono,
    setDono,
    categoriaId,
    setCategoriaId,
    comNota,
    setComNota,
    empresaId,
    setEmpresaId,
    podeSalvar,
    pergunta,
    cancelarPergunta: () => setPergunta(null),
    pedirSalvar,
    pedirApagar: () => setPergunta({ tipo: 'apagar' }),
    escolherEscopo,
    salvar,
    apagar,
    pausar,
    voltar,
  }
}
