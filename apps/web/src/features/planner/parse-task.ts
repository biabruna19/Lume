import { addDays, addMonthsClamped, daysInMonth, dayOf, toDate, weekday, type Day } from './days'
import { firstOccurrence, toRRule, type Recurrence } from './recurrence'
import type { Priority } from './tasks-store'

/**
 * Criar tarefa escrevendo como se fala, sem preencher campos:
 *   "Ligar para o banco amanhã às 15h"   → amanhã, 15:00
 *   "Academia toda segunda e quarta 7h"  → repete seg/qua, 07:00
 *   "Pagar aluguel todo dia 10 !alta"    → todo mês no dia 10, prioridade alta
 *   "Comprar pão #Casa"                  → na lista "Casa"
 * O que não for reconhecido fica no título. Determinístico: nada é inventado.
 */
export type ParsedTask = {
  title: string
  dueOn: Day | null
  dueTime: string | null
  recurrence: string | null
  priority: Priority
  listId: string | null
}

type ListRef = { id: string; name: string }

/** Minúsculas e sem acento, com o mesmo tamanho (as posições continuam valendo). */
const fold = (s: string) =>
  s
    .split('')
    .map((c) => c.normalize('NFD')[0].toLowerCase())
    .join('')

const WEEKDAYS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado']
const WD = '(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:s)?(?:-feiras?)?'
const pad = (n: number) => String(n).padStart(2, '0')

export function parseTask(text: string, opts: { today?: Date; lists?: ListRef[] } = {}): ParsedTask | null {
  const today = dayOf(opts.today ?? new Date())
  let work = fold(text)
  const spans: [number, number][] = []
  /** Procura no texto que sobrou e apaga o trecho achado. */
  const take = (re: RegExp) => {
    const m = re.exec(work)
    if (!m) return null
    spans.push([m.index, m.index + m[0].length])
    work = work.slice(0, m.index) + ' '.repeat(m[0].length) + work.slice(m.index + m[0].length)
    return m
  }

  // repetição
  let rule: Recurrence | null = null
  let ruleStart: Day | null = null
  let m: RegExpExecArray | null
  if ((m = take(/\ba\s+cada\s+(\d{1,2})\s+(dias|semanas|meses|anos)\b/))) {
    const interval = Number(m[1])
    if (interval >= 1) rule = { freq: ({ dias: 'daily', semanas: 'weekly', meses: 'monthly', anos: 'yearly' } as const)[m[2] as 'dias'], interval }
  } else if (take(/\b(?:todo\s+dia\s+util|todos\s+os\s+dias\s+uteis|(?:nos\s+|em\s+)?dias\s+uteis|de\s+segunda\s+a\s+sexta)\b/)) {
    rule = { freq: 'weekly', interval: 1, byDay: [1, 2, 3, 4, 5] }
  } else if ((m = take(/\btodo\s+dia\s+(\d{1,2})\b/))) {
    const d = Number(m[1])
    if (d >= 1 && d <= 31) {
      rule = { freq: 'monthly', interval: 1, byMonthDay: d }
      const [y, mo] = [Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1]
      const thisMonth = `${today.slice(0, 8)}${pad(Math.min(d, daysInMonth(y, mo)))}`
      ruleStart = thisMonth >= today ? thisMonth : addMonthsClamped(thisMonth, 1, d)
    }
  } else if (take(/\b(?:todos\s+os\s+dias|todo\s+dia|diariamente)\b/)) {
    rule = { freq: 'daily', interval: 1 }
  } else if ((m = take(new RegExp(`\\b(?:toda|todo|todas\\s+as|todos\\s+os)\\s+${WD}((?:\\s*(?:,|e)\\s*${WD})*)\\b`)))) {
    const names = [m[1], ...[...(m[2] ?? '').matchAll(new RegExp(WD, 'g'))].map((x) => x[1])]
    rule = { freq: 'weekly', interval: 1, byDay: [...new Set(names.map((n) => WEEKDAYS.indexOf(n)))].sort() }
  } else if (take(/\b(?:toda\s+semana|todas\s+as\s+semanas|semanalmente)\b/)) {
    rule = { freq: 'weekly', interval: 1 }
  } else if (take(/\b(?:todo\s+mes|todos\s+os\s+meses|mensalmente)\b/)) {
    rule = { freq: 'monthly', interval: 1 }
  } else if (take(/\b(?:todo\s+ano|todos\s+os\s+anos|anualmente)\b/)) {
    rule = { freq: 'yearly', interval: 1 }
  }

  // data
  let dueOn: Day | null = null
  if (take(/\b(?:para\s+|pra\s+)?depois\s+de\s+amanha\b/)) dueOn = addDays(today, 2)
  else if (take(/\b(?:para\s+|pra\s+)?amanha\b/)) dueOn = addDays(today, 1)
  else if (take(/\b(?:para\s+|pra\s+)?hoje\b/)) dueOn = today
  else if ((m = take(/\b(?:(?:para|pra|ate)\s+)?(?:(?:o\s+)?dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?\b/))) {
    const [d, mo] = [Number(m[1]), Number(m[2])]
    let y = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : Number(today.slice(0, 4))
    const valid = (yy: number) => mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(yy, mo - 1)
    if (!m[3] && valid(y) && `${y}-${pad(mo)}-${pad(d)}` < today) y += 1
    if (valid(y)) dueOn = `${y}-${pad(mo)}-${pad(d)}`
    else spans.pop()
  } else if ((m = take(/\b(?:(?:para|pra|ate)\s+)?(?:o\s+)?dia\s+(\d{1,2})\b/))) {
    const d = Number(m[1])
    if (d >= 1 && d <= 31) {
      const [y, mo] = [Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1]
      const thisMonth = `${today.slice(0, 8)}${pad(Math.min(d, daysInMonth(y, mo)))}`
      dueOn = thisMonth >= today ? thisMonth : addMonthsClamped(thisMonth, 1, d)
    } else spans.pop()
  } else if ((m = take(new RegExp(`\\b(?:(?:na|no|nesta|neste|para|pra|ate)\\s+(?:a\\s+|o\\s+)?)?(proxima\\s+|proximo\\s+)?${WD}\\b`)))) {
    let diff = (WEEKDAYS.indexOf(m[2]) - weekday(today) + 7) % 7
    if (diff === 0 && m[1]) diff = 7
    dueOn = addDays(today, diff)
  }

  // horário: "15h", "15h30", "15:30", "às 9"
  let dueTime: string | null = null
  if ((m = take(/\b(?:(?:as|a\s+partir\s+das|ate\s+as)\s+)?([01]?\d|2[0-3])(?:h([0-5]\d)?|:([0-5]\d))(?:min)?(?=\s|$|[,.;!])/) ?? take(/\b(?:as|ate\s+as)\s+([01]?\d|2[0-3])\b(?!\s*(?:reais|real|r\$|%))/))) {
    dueTime = `${pad(Number(m[1]))}:${m[2] ?? m[3] ?? '00'}`
  }

  // prioridade
  let priority: Priority = 0
  if ((m = take(/(?:^|\s)!(alta|media|baixa)\b/) ?? take(/\bprioridade\s+(alta|media|baixa)\b/))) priority = ({ alta: 3, media: 2, baixa: 1 } as const)[m[1] as 'alta']
  else if (take(/\burgente\b/)) priority = 3
  else if ((m = take(/(?:^|\s)(!{1,3})(?=\s|$)/))) priority = m[1].length as Priority

  // lista: "#Casa" (só listas que já existem)
  let listId: string | null = null
  const lists = opts.lists ?? []
  for (const hit of work.matchAll(/(?:^|\s)#([\p{L}\d_-]+)/gu)) {
    const key = hit[1].replace(/[-_]/g, '')
    const list = lists.find((l) => fold(l.name).replace(/[\s_-]/g, '') === key)
    if (list) {
      const start = hit.index + hit[0].indexOf('#')
      spans.push([start, start + hit[1].length + 1])
      listId = list.id
      break
    }
  }

  // título: o que sobrou
  let title = text
  for (const [a, b] of [...spans].sort((x, y) => y[0] - x[0])) title = title.slice(0, a) + ' ' + title.slice(b)
  title = title.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1')
  for (let prev = ''; prev !== title; ) {
    prev = title
    title = title.replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, '').replace(/\s+(?:para|pra|de|em|no|na|ate|até|às|as)$/i, '')
  }
  if (!title) return null

  if (rule) {
    const anchor = ruleStart ?? dueOn ?? today
    // guarda o dia pedido: "todo mês" no dia 31 continua no 31 depois de fevereiro
    if (rule.freq === 'monthly' && !rule.byMonthDay) rule.byMonthDay = Number(anchor.slice(8))
    if (rule.freq === 'weekly' && !rule.byDay) rule.byDay = [weekday(anchor)]
    dueOn = firstOccurrence(rule, anchor)
  }
  // horário sem data: hoje
  if (dueTime && !dueOn) dueOn = today

  return { title: title.charAt(0).toUpperCase() + title.slice(1), dueOn, dueTime, recurrence: rule ? toRRule(rule) : null, priority, listId }
}

/** "Hoje" · "Amanhã" · "Ontem" · "sex, 05/12" · "05/12/2027". */
export function shortDay(day: Day, today: Day): string {
  const diff = Math.round((toDate(day).getTime() - toDate(today).getTime()) / 86_400_000)
  if (diff === 0) return 'Hoje'
  if (diff === 1) return 'Amanhã'
  if (diff === -1) return 'Ontem'
  const base = `${day.slice(8)}/${day.slice(5, 7)}`
  if (day.slice(0, 4) !== today.slice(0, 4)) return `${base}/${day.slice(0, 4)}`
  return diff > 1 && diff < 7 ? `${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][weekday(day)]}, ${base}` : base
}
