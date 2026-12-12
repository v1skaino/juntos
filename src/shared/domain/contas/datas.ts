import type { Data, Mes } from '@/shared/domain/contas/types'

function pad(numero: number): string {
  return String(numero).padStart(2, '0')
}

// Divisão inteira que sempre arredonda para baixo, mesmo com índice
// negativo (ao contrário de `%`, que segue o sinal do dividendo).
function divisaoInteira(dividendo: number, divisor: number): number {
  return Math.floor(dividendo / divisor)
}

// Monta a data do dia `dia` em `mes1a12/ano`, ajustando para o último dia
// do mês quando ele não existe (ex.: 31 de fevereiro).
export function diaAjustado(ano: number, mes1a12: number, dia: number): Data {
  const ultimoDiaDoMes = new Date(ano, mes1a12, 0).getDate()
  const diaFinal = Math.min(dia, ultimoDiaDoMes)
  return `${ano}-${pad(mes1a12)}-${pad(diaFinal)}`
}

// Soma (ou subtrai, com `n` negativo) `n` meses a `m`, atravessando o ano.
export function somarMeses(m: Mes, n: number): Mes {
  const [anoTexto, mesTexto] = m.split('-')
  const indice = Number(anoTexto) * 12 + (Number(mesTexto) - 1) + n
  const ano = divisaoInteira(indice, 12)
  const mes = indice - ano * 12 + 1
  return `${ano}-${pad(mes)}`
}

export function mesDe(d: Data): Mes {
  return d.slice(0, 7)
}

// Comparador de datas `YYYY-MM-DD` (ordenáveis como texto).
export function compararDatas(a: Data, b: Data): number {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

// Meses anteriores a `m`, sem incluir `m`, do mais antigo ao mais recente.
export function ultimosMeses(m: Mes, n: number): Mes[] {
  const meses: Mes[] = []
  for (let i = n; i >= 1; i--) {
    meses.push(somarMeses(m, -i))
  }
  return meses
}
