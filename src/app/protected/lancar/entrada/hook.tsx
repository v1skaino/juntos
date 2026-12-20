import { useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAvisoDesfazer } from '@/shared/components/contas/aviso-desfazer'
import type { ParaSalvar } from '@/shared/domain/contas/comandos'
import { mesDe } from '@/shared/domain/contas/datas'
import type { Centavos, Data, Entrada } from '@/shared/domain/contas/types'
import { useAcao, type ResultadoAcao } from '@/shared/hooks/use-acao'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import { hojeLocal } from '@/shared/utils/hoje-local'
import { useOpcoesDaEntrada, type OpcoesDaEntrada } from './opcoes'

const LISTA = '/contas?aba=entradas'

type UseLancarEntrada = {
  titulo: string
  /** `?editar=` de uma entrada que não existe (mais). */
  naoEncontrada: boolean
  /** Apagando: a entrada some antes de voltar para a lista. */
  saindo: boolean
  /** A entrada que está sendo editada (`?editar=`). */
  original: Entrada | null
  hoje: Data
  opcoes: OpcoesDaEntrada
  valor: Centavos | null
  setValor(v: Centavos | null): void
  descricao: string
  setDescricao(v: string): void
  dono: string
  setDono(v: string): void
  categoriaId: string | null
  setCategoriaId(v: string): void
  data: Data
  setData(v: Data): void
  comNota: boolean
  setComNota(v: boolean): void
  empresaId: string | null
  setEmpresaId(v: string): void
  numeroNota: string
  setNumeroNota(v: string): void
  podeSalvar: boolean
  salvar: ResultadoAcao<[]>
  apagar: ResultadoAcao<[]>
  repetir(): void
  voltar(): void
}

// Nova entrada (`/lancar/entrada`), edição (`?editar={id}`) ou "Repetir"
// (`?repetir={id}`: os mesmos dados de uma entrada já recebida, como nova e
// com a data de hoje). Salvar exige valor, descrição e categoria e, com nota
// fiscal, a empresa (o número da nota é opcional).
export function useLancarEntrada(): UseLancarEntrada {
  useCena('topo')

  const navigate = useNavigate()
  const location = useLocation()
  const [busca] = useSearchParams()
  const { dados, acoes } = useContas()
  const { avisarExclusao } = useAvisoDesfazer()
  const hoje = hojeLocal()

  const editarId = busca.get('editar')
  const repetirId = busca.get('repetir')
  const buscar = (id: string | null) =>
    id ? (dados?.entradas.find((e) => e.id === id && !e.apagadoEm) ?? null) : null
  const original = buscar(editarId)
  const modelo = original ?? buscar(repetirId)

  const opcoes = useOpcoesDaEntrada(dados, modelo ?? {})
  const [valor, setValor] = useState<Centavos | null>(modelo?.valor ?? null)
  const [descricao, setDescricao] = useState(modelo?.descricao ?? '')
  const [dono, setDono] = useState(modelo?.dono ?? opcoes.eu)
  const [categoriaId, setCategoriaId] = useState<string | null>(
    modelo?.categoriaId ?? opcoes.categorias[0]?.valor ?? null,
  )
  const [data, setData] = useState<Data>(original?.data ?? hoje)
  const [comNota, setComNotaBruto] = useState(!!modelo?.empresaId)
  const [empresaId, setEmpresaId] = useState<string | null>(modelo?.empresaId ?? null)
  const [numeroNota, setNumeroNota] = useState(original?.numeroNota ?? '')
  const [saindo, setSaindo] = useState(false)

  function setComNota(ligado: boolean) {
    setComNotaBruto(ligado)
    // Uma empresa só: já vem escolhida.
    if (ligado && !empresaId && opcoes.empresas.length === 1) {
      setEmpresaId(opcoes.empresas[0].valor)
    }
  }

  const voltar = () => {
    if (location.key !== 'default') navigate(-1)
    else navigate(LISTA, { replace: true })
  }
  const irParaLista = (mes: string) => navigate(`${LISTA}&mes=${mes}`, { replace: true })

  const podeSalvar =
    valor !== null &&
    valor > 0 &&
    descricao.trim() !== '' &&
    categoriaId !== null &&
    data !== '' &&
    (!comNota || empresaId !== null)

  const salvar = useAcao(async () => {
    if (!podeSalvar || valor === null || categoriaId === null) return
    const entrada: ParaSalvar<Entrada> = {
      ...(original ?? {}),
      descricao: descricao.trim(),
      valor,
      data,
      dono,
      categoriaId,
    }
    delete entrada.empresaId
    delete entrada.numeroNota
    if (comNota && empresaId) {
      entrada.empresaId = empresaId
      if (numeroNota.trim()) entrada.numeroNota = numeroNota.trim()
    }
    await acoes.salvarEntrada(entrada)
    irParaLista(mesDe(data))
  })

  const apagar = useAcao(async () => {
    if (!original) return
    setSaindo(true)
    try {
      await acoes.salvarEntrada({ ...original, apagadoEm: hoje })
    } catch (erro) {
      setSaindo(false)
      throw erro
    }
    avisarExclusao('Entrada apagada')
    irParaLista(mesDe(original.data))
  })

  return {
    titulo: original ? 'Editar entrada' : 'Nova entrada',
    naoEncontrada: editarId !== null && !original && !saindo,
    saindo,
    original,
    hoje,
    opcoes,
    valor,
    setValor,
    descricao,
    setDescricao,
    dono,
    setDono,
    categoriaId,
    setCategoriaId,
    data,
    setData,
    comNota,
    setComNota,
    empresaId,
    setEmpresaId,
    numeroNota,
    setNumeroNota,
    podeSalvar,
    salvar,
    apagar,
    repetir: () => {
      if (original) navigate(`/lancar/entrada?repetir=${encodeURIComponent(original.id)}`)
    },
    voltar,
  }
}
