import { somarMeses } from '@/shared/domain/contas/datas'
import type { Agora, EscopoEdicao, PlanoDeEscrita } from '@/shared/domain/contas/editar-regra'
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

// Entradas ligadas a `recebimentoId` cujo mês marcado passa no `filtro`
// trocam o ponteiro para `novoId` (valor e data nunca mudam).
function repontarEntradas(
  dados: DadosContas,
  recebimentoId: string,
  filtro: (mes: Mes) => boolean,
  novoId: string,
): PlanoDeEscrita['atualizar'] {
  return dados.entradas
    .filter(
      (e) =>
        ativo(e) &&
        e.recebimentoId === recebimentoId &&
        e.mesRecebimento !== undefined &&
        filtro(e.mesRecebimento),
    )
    .map((e) => ({ aba: 'entradas' as const, id: e.id, campos: { recebimentoId: novoId } }))
}

// Cópia da regra `base` como recebimento novo, de `desdeMes` até antes de
// `encerradoDesde` (sem ele = sem fim).
function copiaDaRegra(
  base: Recebimento,
  desdeMes: Mes,
  encerradoDesde: Mes | undefined,
  agora: Agora,
): Recebimento {
  const copia: Recebimento = { ...base, ...novoRegistro(agora), desdeMes }
  delete copia.apagadoEm
  if (encerradoDesde === undefined) delete copia.encerradoDesde
  else copia.encerradoDesde = encerradoDesde
  return copia
}

// Mês de fim (exclusivo) mais cedo entre o que a regra já tinha e `mes`.
function encerrarEm(r: Recebimento, mes: Mes): Mes {
  return r.encerradoDesde !== undefined && r.encerradoDesde < mes ? r.encerradoDesde : mes
}

// Cria ou edita um recebimento fixo. Na edição, `escopo` (a partir de `mes`)
// diz até onde a mudança vale — ver "Recebimento fixo" em
// docs/referencia/comandos.md:
// - `todos` (ou sem escopo): muda a regra inteira (entradas já marcadas não
//   mudam); apagar = apagar a regra.
// - `proximos`: a regra antiga termina antes de `mes` e uma nova (com a
//   mudança) começa em `mes`; apagar = encerrar a partir de `mes`.
// - `este`: só `mes` muda (a regra é cortada em três: antes, `mes` com a
//   mudança, depois igual a antes); apagar = pausar só `mes`.
// As entradas dos meses que passam para uma regra nova trocam o ponteiro.
// Começando em `mes` (ou depois), `proximos` vale como `todos`.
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
  if (!existente || !escopo || escopo === 'todos' || mes === undefined) {
    return montarSalvar(dados, 'recebimentos', recebimento, agora)
  }
  if (escopo === 'proximos' && mes <= existente.desdeMes) {
    return montarSalvar(dados, 'recebimentos', recebimento, agora)
  }

  const novo = { ...existente, ...recebimento } as Recebimento
  const apagar = !!recebimento.apagadoEm
  const mudou = Object.keys(diferencas(existente, novo)).length > 0
  if (!mudou) return { plano: PLANO_VAZIO, valor: existente }

  const atualizar = (campos: object) => ({
    aba: 'recebimentos' as const,
    id: existente.id,
    campos,
  })

  if (escopo === 'proximos') {
    const fim = encerrarEm(existente, mes)
    if (apagar) {
      const plano = { inserir: {}, atualizar: [atualizar({ encerradoDesde: fim })] }
      return { plano, valor: { ...existente, encerradoDesde: fim }, exclusao: true }
    }
    const daqui = copiaDaRegra(novo, mes, existente.encerradoDesde, agora)
    return {
      plano: {
        inserir: { recebimentos: [daqui] },
        atualizar: [
          atualizar({ encerradoDesde: fim }),
          ...repontarEntradas(dados, existente.id, (m) => m >= mes, daqui.id),
        ],
      },
      valor: daqui,
    }
  }

  // Só este mês.
  if (apagar) {
    const pausado = pausarSoUmMes(existente, mes)
    const plano = { inserir: {}, atualizar: [atualizar({ pausas: pausado.pausas })] }
    return { plano, valor: pausado, exclusao: true }
  }
  const seguinte = somarMeses(mes, 1)
  const doMes = copiaDaRegra(novo, mes, seguinte, agora)
  const continua = existente.encerradoDesde === undefined || seguinte < existente.encerradoDesde
  const depois = continua
    ? copiaDaRegra(existente, seguinte, existente.encerradoDesde, agora)
    : null
  return {
    plano: {
      inserir: { recebimentos: depois ? [doMes, depois] : [doMes] },
      atualizar: [
        atualizar({ encerradoDesde: encerrarEm(existente, mes) }),
        ...repontarEntradas(dados, existente.id, (m) => m === mes, doMes.id),
        ...(depois ? repontarEntradas(dados, existente.id, (m) => m > mes, depois.id) : []),
      ],
    },
    valor: doMes,
  }
}

// Pausa de um mês só (`mes` ≤ m < mês seguinte).
function pausarSoUmMes(r: Recebimento, mes: Mes): Recebimento {
  return { ...r, pausas: [...(r.pausas ?? []), { desde: mes, ate: somarMeses(mes, 1) }] }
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
