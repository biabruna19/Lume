/** Datas em pt-BR com nomes fixos (resultado idêntico em qualquer navegador). */
export const monthNames = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
] as const
export const monthShort = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'] as const
/** Semana começando no domingo (D S T Q Q S S), como na prancha. */
export const weekdayInitials = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const
export const weekdayNames = [
  'Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado',
] as const

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

export function addMonths(d: Date, amount: number) {
  return new Date(d.getFullYear(), d.getMonth() + amount, 1)
}

export type CalendarDay = { date: Date; inMonth: boolean }

/** Semanas completas (dom–sáb) do mês, incluindo dias vizinhos para fechar as bordas. */
export function buildMonthGrid(month: Date): CalendarDay[][] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const cursor = new Date(first)
  cursor.setDate(1 - first.getDay())
  const weeks: CalendarDay[][] = []
  do {
    const week: CalendarDay[] = []
    for (let i = 0; i < 7; i++) {
      week.push({ date: new Date(cursor), inMonth: cursor.getMonth() === month.getMonth() })
      cursor.setDate(cursor.getDate() + 1)
    }
    weeks.push(week)
  } while (cursor.getMonth() === month.getMonth())
  return weeks
}

/** "Hoje, 03 de Dez" · "Amanhã, 04 de Dez" · "Sexta-feira, 05 de Dez". */
export function formatDayLabel(d: Date, today = new Date()) {
  const tail = `${String(d.getDate()).padStart(2, '0')} de ${monthShort[d.getMonth()]}`
  const diff = Math.round((startOfDay(d).getTime() - startOfDay(today).getTime()) / 86_400_000)
  if (diff === 0) return `Hoje, ${tail}`
  if (diff === 1) return `Amanhã, ${tail}`
  if (diff === -1) return `Ontem, ${tail}`
  return `${weekdayNames[d.getDay()]}, ${tail}`
}

