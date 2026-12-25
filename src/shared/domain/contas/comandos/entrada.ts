import {
  aplicarPlano,
  type Agora,
  type EscopoEdicao,
  type PlanoDeEscrita,
} from '@/shared/domain/contas/editar-regra'
import { naoVemNoMes, pausadoNoMes, valorDoRecebimento } from '@/shared/domain/contas/ocorrencias'
import type {
  Centavos,
  DadosContas,
  Data,
  Entrada,
  Mes,
  Recebimento,
} from '@/shared/domain/contas/types'
import {
  ativo,
  diferencas,
  montarSalvar,
  PLANO_VAZIO,
  novoRegistro,
  planoInserir,
  type ParaSalvar,
  type ResultadoComando,
} from './comum'

export function salvarEntrada(
  dados: DadosContas,
  entrada: ParaSalvar<Entrada>,
  agora: Agora,
): ResultadoComando<Entrada> {
  return montarSalvar(dados, 'entradas', entrada, agora)
}

type Pausa = { desde: Mes; ate?: Mes }
type Atualizacao = PlanoDeEscrita['atualizar'][number]

// Campos que, editados em "todos", valem para a cadeia inteira (a regra
// editada e as ligadas por `origemId`). Valor e dia mudam só a regra editada,
// como nas contas.
const CAMPOS_DA_CADEIA = ['descricao', 'categoriaId', 'dono', 'empresaId'] as const

const MENSAGEM_ANTES_DO_INICIO = 'Esse recebimento ainda não valia nesse mês.'
const MENSAGEM_SO_VALOR =
  'Só este mês muda só o valor. Para mudar o resto, escolha "Este e os próximos" ou "Todos os meses".'

// Regras ativas da mesma cadeia: sobe pelo `origemId` até a primeira e desce
// por todas as criadas a partir dela ("Este e os próximos").
function cadeiaDe(dados: DadosContas, r: Recebimento): Recebimento[] {
  const ativas = dados.recebimentos.filter(ativo)
  let raiz = r
  const vistas = new Set([r.id])
  while (raiz.origemId) {
    const origem = ativas.find((x) => x.id === raiz.origemId)
    if (!origem || vistas.has(origem.id)) break
    vistas.add(origem.id)
    raiz = origem
  }
  const cadeia = [raiz]
  const ids = new Set([raiz.id])
  for (let i = 0; i < cadeia.length; i++) {
    for (const filha of ativas) {
      if (filha.origemId === cadeia[i].id && !ids.has(filha.id)) {
        ids.add(filha.id)
        cadeia.push(filha)
      }
    }
  }
  return cadeia
}

function valeEm(r: Recebimento, mes: Mes): boolean {
  return r.desdeMes <= mes && (r.encerradoDesde === undefined || mes < r.encerradoDesde)
}

// Se a regra tem algum mês a partir de `mes`.
function seguePor(r: Recebimento, mes: Mes): boolean {
  return r.encerradoDesde === undefined || r.encerradoDesde > mes
}

// Mês de fim (exclusivo) mais cedo entre o que a regra já tinha e `mes`.
function encerrarEm(r: Recebimento, mes: Mes): Mes {
  return r.encerradoDesde !== undefined && r.encerradoDesde < mes ? r.encerradoDesde : mes
}

function atualizar(id: string, campos: object): Atualizacao {
  return { aba: 'recebimentos', id, campos }
}

// Entradas ligadas a `recebimentoId` marcadas a partir de `mes` trocam o
// ponteiro para `novoId` (valor e data nunca mudam).
function repontarEntradas(
  dados: DadosContas,
  recebimentoId: string,
  mes: Mes,
  novoId: string,
): Atualizacao[] {
  return dados.entradas
    .filter(
      (e) =>
        ativo(e) &&
        e.recebimentoId === recebimentoId &&
        e.mesRecebimento !== undefined &&
        e.mesRecebimento >= mes,
    )
    .map((e) => ({ aba: 'entradas' as const, id: e.id, campos: { recebimentoId: novoId } }))
}

type AjustesDoMes = Recebimento['valoresPorMes']

function ouNada(lista: NonNullable<AjustesDoMes>): AjustesDoMes {
  return lista.length > 0 ? lista : undefined
}

// Os meses que "não vêm" (ajuste de R$ 0 do "Só este mês" apagado), de
// `desde` em diante: ficam mesmo quando o valor muda e os outros ajustes caem.
function naoVemDesde(r: Recebimento, desde = ''): NonNullable<AjustesDoMes> {
  return (r.valoresPorMes ?? []).filter((v) => v.valor === 0 && v.mes >= desde)
}

// Ajustes "Só este mês" de antes de `mes` mais os "não vem" de `mes` em
// diante (os outros ajustes de `mes` em diante caem quando o valor muda dali
// para frente).
function ajustesAntesDe(r: Recebimento, mes: Mes): AjustesDoMes {
  const antes = (r.valoresPorMes ?? []).filter((v) => v.mes < mes)
  return ouNada([...antes, ...naoVemDesde(r, mes)])
}

function resultado(
  dados: DadosContas,
  plano: PlanoDeEscrita,
  id: string,
  exclusao = false,
): ResultadoComando<Recebimento> {
  const depois = aplicarPlano(dados, plano).recebimentos.find((r) => r.id === id)
  return { plano, ...(depois && { valor: depois }), ...(exclusao && { exclusao }) }
}

function editarTodos(
  dados: DadosContas,
  existente: Recebimento,
  campos: Record<string, unknown>,
): ResultadoComando<Recebimento> {
  const cadeia = cadeiaDe(dados, existente)
  if (campos.apagadoEm) {
    const plano = {
      inserir: {},
      atualizar: cadeia.map((r) => atualizar(r.id, { apagadoEm: campos.apagadoEm })),
    }
    return resultado(dados, plano, existente.id, true)
  }
  const daEditada = { ...campos }
  if ('valor' in campos && !('valoresPorMes' in campos) && existente.valoresPorMes) {
    daEditada.valoresPorMes = ouNada(naoVemDesde(existente))
  }
  const daCadeia: Record<string, unknown> = {}
  for (const campo of CAMPOS_DA_CADEIA) if (campo in campos) daCadeia[campo] = campos[campo]
  const outras = Object.keys(daCadeia).length > 0 ? cadeia.filter((r) => r.id !== existente.id) : []
  const plano = {
    inserir: {},
    atualizar: [
      atualizar(existente.id, daEditada),
      ...outras.map((r) => atualizar(r.id, daCadeia)),
    ],
  }
  return resultado(dados, plano, existente.id)
}

// "Só este mês": o valor novo é comparado com o valor que o mês já tem (o
// ajuste dele, ou o da regra). Igual ao da regra = tira o ajuste do mês.
function editarEste(
  dados: DadosContas,
  alvo: Recebimento,
  campos: Record<string, unknown>,
  valorNovo: Centavos,
  mes: Mes,
): ResultadoComando<Recebimento> {
  // Apagar só este mês: o mês "não vem" (ajuste de R$ 0), e não uma pausa —
  // assim a tela mostra "não vem este mês" com "Voltar a receber", e as
  // pausas de verdade continuam com "Retomar".
  if (campos.apagadoEm) {
    const valoresPorMes = [
      ...(alvo.valoresPorMes ?? []).filter((v) => v.mes !== mes),
      { mes, valor: 0 },
    ]
    return resultado(
      dados,
      { inserir: {}, atualizar: [atualizar(alvo.id, { valoresPorMes })] },
      alvo.id,
      true,
    )
  }
  if (Object.keys(campos).some((c) => c !== 'valor')) throw new Error(MENSAGEM_SO_VALOR)
  if (valorNovo === valorDoRecebimento(alvo, mes)) return { plano: PLANO_VAZIO, valor: alvo }
  const outros = (alvo.valoresPorMes ?? []).filter((v) => v.mes !== mes)
  const lista = valorNovo === alvo.valor ? outros : [...outros, { mes, valor: valorNovo }]
  const valoresPorMes = lista.length > 0 ? lista : undefined
  return resultado(
    dados,
    { inserir: {}, atualizar: [atualizar(alvo.id, { valoresPorMes })] },
    alvo.id,
  )
}

function editarProximos(
  dados: DadosContas,
  alvo: Recebimento,
  campos: Record<string, unknown>,
  mes: Mes,
  agora: Agora,
): ResultadoComando<Recebimento> {
  // As regras da cadeia que começam depois de `mes` recebem a mesma mudança.
  const seguintes = cadeiaDe(dados, alvo).filter((r) => r.id !== alvo.id && r.desdeMes > mes)
  const mudaValor = 'valor' in campos
  const naSeguinte = (r: Recebimento) =>
    mudaValor && r.valoresPorMes ? { ...campos, valoresPorMes: ouNada(naoVemDesde(r)) } : campos

  if (campos.apagadoEm) {
    const plano = {
      inserir: {},
      atualizar: [
        atualizar(alvo.id, { encerradoDesde: encerrarEm(alvo, mes) }),
        ...seguintes.map((r) => atualizar(r.id, { apagadoEm: campos.apagadoEm })),
      ],
    }
    return resultado(dados, plano, alvo.id, true)
  }

  if (mes <= alvo.desdeMes) {
    const daAlvo =
      mudaValor && alvo.valoresPorMes
        ? { ...campos, valoresPorMes: ajustesAntesDe(alvo, mes) }
        : campos
    const plano = {
      inserir: {},
      atualizar: [
        atualizar(alvo.id, daAlvo),
        ...seguintes.map((r) => atualizar(r.id, naSeguinte(r))),
      ],
    }
    return resultado(dados, plano, alvo.id)
  }

  const nova: Recebimento = {
    ...alvo,
    ...(campos as Partial<Recebimento>),
    ...novoRegistro(agora),
    origemId: alvo.id,
    desdeMes: mes,
  }
  const ajustes = mudaValor
    ? naoVemDesde(alvo, mes)
    : (alvo.valoresPorMes ?? []).filter((v) => v.mes >= mes)
  if (ajustes.length > 0) nova.valoresPorMes = ajustes
  else delete nova.valoresPorMes
  for (const [campo, valor] of Object.entries(nova)) {
    if (valor === undefined) delete (nova as Record<string, unknown>)[campo]
  }
  const plano = {
    inserir: { recebimentos: [nova] },
    atualizar: [
      atualizar(alvo.id, { encerradoDesde: encerrarEm(alvo, mes) }),
      ...repontarEntradas(dados, alvo.id, mes, nova.id),
      ...seguintes.map((r) => atualizar(r.id, naSeguinte(r))),
    ],
  }
  return resultado(dados, plano, nova.id)
}

// Cria ou edita um recebimento fixo. Na edição, `escopo` diz até onde a
// mudança vale, a partir de `mes` — ver "Recebimento fixo" em
// docs/referencia/comandos.md:
// - `todos` (ou sem escopo): descrição, categoria, dono e empresa mudam a
//   cadeia inteira; valor e dia, só a regra editada (sem os ajustes do mês,
//   menos os "não vem");
//   apagar = apagar a cadeia.
// - `proximos`: a regra que vale em `mes` termina antes dele e uma nova (com
//   a mudança e `origemId` = a antiga) começa em `mes`; as regras da cadeia
//   que vêm depois recebem a mesma mudança; apagar = nada de `mes` em diante.
// - `este`: só o valor de `mes` (um ajuste em `valoresPorMes` na mesma
//   regra); apagar = o mês "não vem" (ajuste de R$ 0 em `valoresPorMes`).
export function salvarRecebimento(
  dados: DadosContas,
  recebimento: ParaSalvar<Recebimento>,
  escopo: EscopoEdicao | undefined,
  mes: Mes | undefined,
  agora: Agora,
): ResultadoComando<Recebimento> {
  const existente = recebimento.id
    ? dados.recebimentos.find((r) => r.id === recebimento.id && ativo(r))
    : undefined
  if (!existente || !escopo) return montarSalvar(dados, 'recebimentos', recebimento, agora)

  const campos = diferencas(existente, { ...existente, ...recebimento })

  // A regra da cadeia que vale em `mes` (a tela abre a do mês, mas pode ser
  // uma irmã).
  const alvo =
    mes === undefined
      ? existente
      : (cadeiaDe(dados, existente).find((r) => valeEm(r, mes)) ?? existente)
  if (escopo === 'este' && mes !== undefined) {
    if (!valeEm(alvo, mes)) throw new Error(MENSAGEM_ANTES_DO_INICIO)
    return editarEste(dados, alvo, campos, recebimento.valor ?? alvo.valor, mes)
  }

  if (Object.keys(campos).length === 0) return { plano: PLANO_VAZIO, valor: existente }
  if (escopo === 'todos' || mes === undefined) return editarTodos(dados, existente, campos)
  return editarProximos(dados, alvo, campos, mes, agora)
}

// A pausa do recebimento a partir de `mes` em cada regra da cadeia que segue
// por `mes` (sem fim, até "Retomar").
export function pausarRecebimento(
  dados: DadosContas,
  recebimentoId: string,
  mes: Mes,
): ResultadoComando<Recebimento> {
  const r = dados.recebimentos.find((x) => x.id === recebimentoId && ativo(x))
  if (!r) throw new Error(`Recebimento ${recebimentoId} não encontrado`)
  const atualizacoes = cadeiaDe(dados, r)
    .filter((x) => seguePor(x, mes))
    .flatMap((x) => {
      const desde = x.desdeMes > mes ? x.desdeMes : mes
      if (pausadoNoMes(x, desde)) return []
      return [atualizar(x.id, { pausas: [...(x.pausas ?? []), { desde }] })]
    })
  return resultado(dados, { inserir: {}, atualizar: atualizacoes }, r.id)
}

// Pausas da regra sem a que cobre `mes` (termina em `mes`, ou some se começa
// nele) e sem as pausas sem fim que começam depois. O `pausadoDesde` legado
// vira uma pausa em `pausas`.
function semPausaDesde(x: Recebimento, mes: Mes): object | null {
  const todas: Pausa[] = [
    ...(x.pausas ?? []),
    ...(x.pausadoDesde !== undefined ? [{ desde: x.pausadoDesde }] : []),
  ]
  const pausas = todas.flatMap((p): Pausa[] => {
    const cobre = p.desde <= mes && (p.ate === undefined || mes < p.ate)
    if (cobre) return p.desde >= mes ? [] : [{ desde: p.desde, ate: mes }]
    if (p.ate === undefined && p.desde > mes) return []
    return [p]
  })
  if (JSON.stringify(pausas) === JSON.stringify(x.pausas ?? []) && x.pausadoDesde === undefined) {
    return null
  }
  return {
    pausas: pausas.length > 0 ? pausas : undefined,
    ...(x.pausadoDesde !== undefined && { pausadoDesde: undefined }),
  }
}

// Sem o "não vem" de `mes` (ajuste de R$ 0 do "Só este mês" apagado).
function semNaoVem(x: Recebimento, mes: Mes): object | null {
  if (!naoVemNoMes(x, mes)) return null
  const resto = (x.valoresPorMes ?? []).filter((v) => v.mes !== mes)
  return { valoresPorMes: resto.length > 0 ? resto : undefined }
}

// O recebimento de volta a partir de `mes`, em toda a cadeia (sem a pausa
// que cobre `mes`); também desfaz o "não vem" de `mes` ("Voltar a receber").
export function retomarRecebimento(
  dados: DadosContas,
  recebimentoId: string,
  mes: Mes,
): ResultadoComando<Recebimento> {
  const r = dados.recebimentos.find((x) => x.id === recebimentoId && ativo(x))
  if (!r) throw new Error(`Recebimento ${recebimentoId} não encontrado`)
  const atualizacoes = cadeiaDe(dados, r)
    .filter((x) => seguePor(x, mes))
    .flatMap((x) => {
      const campos = { ...semPausaDesde(x, mes), ...semNaoVem(x, mes) }
      return Object.keys(campos).length > 0 ? [atualizar(x.id, campos)] : []
    })
  return resultado(dados, { inserir: {}, atualizar: atualizacoes }, r.id)
}

// Marca um recebimento recorrente como recebido no mês: vira uma entrada
// ligada a ele. Cada mês só pode ser marcado uma vez.
export function receber(
  dados: DadosContas,
  recebimentoId: string,
  mes: Mes,
  valor: Centavos,
  data: Data,
  agora: Agora,
): ResultadoComando {
  const recebimento = dados.recebimentos.find((r) => r.id === recebimentoId && ativo(r))
  if (!recebimento) throw new Error(`Recebimento ${recebimentoId} não encontrado`)
  const jaRecebido = dados.entradas.some(
    (e) => ativo(e) && e.recebimentoId === recebimentoId && e.mesRecebimento === mes,
  )
  if (jaRecebido) throw new Error('Esse recebimento já foi marcado neste mês.')
  const entrada: Entrada = {
    ...novoRegistro(agora),
    descricao: recebimento.descricao,
    valor,
    data,
    dono: recebimento.dono,
    categoriaId: recebimento.categoriaId,
    ...(recebimento.empresaId && { empresaId: recebimento.empresaId }),
    recebimentoId,
    mesRecebimento: mes,
  }
  return { plano: planoInserir('entradas', entrada) }
}
