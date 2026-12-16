/**
 * Interpretador determinístico do lançamento rápido (sem IA), por exemplo:
 * "Mc Donalds - 80 reais", "Uber 32,50", "Recebi 1800 salário",
 * "Restaurante 120 ontem", "Notebook 3x de 200 reais".
 *
 * Valores sempre em centavos inteiros (sem float). Se houver ambiguidade
 * importante (dois números e nada indicando qual é o valor), devolve as
 * opções em `amountOptions` para a tela perguntar.
 */
export type EntryType = 'expense' | 'income'

export type ParsedEntry = {
  description: string
  /** Onde foi a compra, separado do que foi comprado. */
  place?: string
  /** Valor total (em parcelas: a soma de todas). */
  amountCents: number
  type: EntryType
  category: string
  /** Data da compra/recebimento (AAAA-MM-DD, local). */
  date: string
  /** Parcelas (centavos de cada uma, a primeira absorve o resto da divisão). */
  installments?: number[]
  /** Quando há mais de um valor possível: a tela pergunta qual é. */
  amountOptions?: number[]
  /** A categoria veio do que a pessoa já corrigiu antes. */
  learned?: boolean
  /** Conta ou cartão citado no texto ("no crédito", "no Nubank", "em dinheiro"). */
  methodId?: string
}

/** O mínimo de uma conta/cartão que o interpretador precisa. */
export type MethodRef = { id: string; name: string; kind: 'account' | 'card'; accountKind?: string }

export type ParseOptions = {
  today?: Date
  /** Regras aprendidas: chave do estabelecimento → categoria. */
  learnedRules?: Record<string, string>
  /** Contas e cartões cadastrados. */
  methods?: MethodRef[]
  /** Último usado: desempata quando o texto diz só "no crédito" e há vários cartões. */
  lastMethodId?: string
}

const INCOME = /\b(recebi|recebido|receb[ie]mento|sal[aá]rio|entrada|ganhei|rendimento|reembolso|freela|pix recebido)\b/i

/** Palavras-chave → categoria. A primeira que casar vence. */
export const CATEGORY_RULES: [string, RegExp][] = [
  ['Salário', /\bsal[aá]rio\b/i],
  ['Assinaturas', /\b(netflix|spotify|disney\+?|prime video|amazon prime|hbo|max|globoplay|deezer|youtube premium|icloud|google one|chatgpt|assinatura)\b/i],
  ['Viagens', /\b(viagem|hotel|pousada|airbnb|passagem|a[eé]reo|hospedagem|latam)\b/i],
  ['Contas', /\b(conta de (luz|[aá]gua|g[aá]s|internet|celular)|luz|energia|[aá]gua|internet|celular|telefone|g[aá]s|boleto)\b/i],
  ['Alimentação', /\b(mc ?donald'?s?|burger( king)?|bk|subway|ifood|rappi|restaurante|lanche|lanchonete|pizza|pizzaria|padaria|mercado|supermercado|caf[eé]|almo[cç]o|jantar|a[cç]ougue|feira|hortifruti|sorvete|a[cç]a[ií])\b/i],
  ['Transporte', /\b(uber|99|99pop|t[aá]xi|gasolina|combust[ií]vel|posto|[oô]nibus|metr[oô]|estacionamento|ped[aá]gio|bilhete [uú]nico)\b/i],
  ['Moradia', /\b(aluguel|condom[ií]nio|iptu|reforma|faxina|diarista)\b/i],
  ['Saúde', /\b(farm[aá]cia|drogaria|rem[eé]dio|m[eé]dico|consulta|exame|academia|dentista|plano de sa[uú]de|psic[oó]log[oa]|terapia)\b/i],
  ['Lazer', /\b(cinema|show|bar|balada|passeio|jogo|teatro|ingresso|parque)\b/i],
  ['Educação', /\b(curso|faculdade|escola|livro|mensalidade|apostila)\b/i],
  ['Compras', /\b(roupa|loja|shopping|presente|amazon|shopee|mercado livre|magalu|shein|notebook|celular novo|eletr[oô]nico|eletrodom[eé]stico|geladeira|fog[aã]o|m[aá]quina de lavar|televis[aã]o|tv|m[oó]vel|m[oó]veis|sof[aá])\b/i],
]

/** Nomes de estabelecimentos escritos do jeito certo. */
export const MERCHANTS: [RegExp, string][] = [
  [/^mc ?donald'?s?$/i, "McDonald's"],
  [/^burger king$/i, 'Burger King'],
  [/^ifood$/i, 'iFood'],
  [/^uber$/i, 'Uber'],
  [/^netflix$/i, 'Netflix'],
  [/^spotify$/i, 'Spotify'],
  [/^amazon$/i, 'Amazon'],
  [/^shopee$/i, 'Shopee'],
  [/^mercado livre$/i, 'Mercado Livre'],
  [/^airbnb$/i, 'Airbnb'],
  [/^disney\+?$/i, 'Disney+'],
]

const capital = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)
const properName = (s: string) => MERCHANTS.find(([re]) => re.test(s))?.[1] ?? capital(s)

/**
 * Separa lugar e item: "blusa na Renner", "Renner - blusa", "Renner, blusa",
 * "Shopee fone". Sem pista clara, fica tudo na descrição.
 */
export function splitPlace(raw: string): { place?: string; item: string } {
  const parts = raw.split(/\s+[-–—|]\s+|\s*[:;|]\s*|,\s+/).map((x) => x.trim()).filter(Boolean)
  if (parts.length >= 2) return { place: parts[0], item: parts.slice(1).join(' ') }
  const text = parts[0] ?? ''
  const prep = /^(.+)\s+(?:no|na|nos|nas|em)\s+(.+)$/i.exec(text)
  if (prep) return { place: prep[2], item: prep[1] }
  const known = /^(mc ?donald'?s?|burger king|ifood|amazon|shopee|shein|mercado livre|magalu|renner|riachuelo|c&a)\s+(.+)$/i.exec(text)
  if (known) return { place: known[1], item: known[2] }
  return { item: text }
}

const pad = (n: number) => String(n).padStart(2, '0')
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** "1.234,56" | "80" | "23,5" | "80.50" → centavos inteiros. */
export function toCents(raw: string): number | null {
  let int: string
  let frac = ''
  if (raw.includes(',')) {
    ;[int, frac] = raw.split(',')
    int = int.replace(/\./g, '')
  } else if (/^\d+\.\d{1,2}$/.test(raw)) {
    ;[int, frac] = raw.split('.')
  } else {
    int = raw.replace(/\./g, '')
  }
  if (!/^\d+$/.test(int) || (frac && !/^\d{1,2}$/.test(frac))) return null
  const cents = Number(int) * 100 + Number((frac + '00').slice(0, 2))
  return Number.isSafeInteger(cents) ? cents : null
}

/** Divide um total em n parcelas inteiras; o resto vai na primeira (como fazem as lojas). */
export function splitInstallments(totalCents: number, n: number): number[] {
  const base = Math.floor(totalCents / n)
  return Array.from({ length: n }, (_, i) => (i === 0 ? totalCents - base * (n - 1) : base))
}

/** Chave estável de um estabelecimento: minúsculas, sem acento nem pontuação. */
export function merchantKey(description: string): string {
  return description
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const AMOUNT = String.raw`(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)`

type Span = { start: number; end: number }

function extractDate(text: string, today: Date): { date: string; span?: Span } {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const rel: [RegExp, number][] = [
    [/\banteontem\b/i, -2],
    [/\bontem\b/i, -1],
    [/\bhoje\b/i, 0],
  ]
  for (const [re, offset] of rel) {
    const m = re.exec(text)
    if (m) return { date: isoDate(new Date(t.getFullYear(), t.getMonth(), t.getDate() + offset)), span: { start: m.index, end: m.index + m[0].length } }
  }
  const dm = /\b(?:(?:em|no dia|dia)\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?\b/i.exec(text)
  if (dm) {
    const day = Number(dm[1])
    const month = Number(dm[2]) - 1
    let year = dm[3] ? Number(dm[3].length === 2 ? `20${dm[3]}` : dm[3]) : t.getFullYear()
    let d = new Date(year, month, day)
    // sem ano e no futuro: é do ano passado ("28/12" escrito em janeiro)
    if (!dm[3] && d > t) d = new Date(--year, month, day)
    if (d.getMonth() === month && d.getDate() === day) return { date: isoDate(d), span: { start: dm.index, end: dm.index + dm[0].length } }
  }
  const dia = /\b(?:no\s+)?dia\s+(\d{1,2})\b/i.exec(text)
  if (dia) {
    const day = Number(dia[1])
    let d = new Date(t.getFullYear(), t.getMonth(), day)
    if (d > t) d = new Date(t.getFullYear(), t.getMonth() - 1, day)
    if (d.getDate() === day) return { date: isoDate(d), span: { start: dia.index, end: dia.index + dia[0].length } }
  }
  return { date: isoDate(t) }
}

const cut = (text: string, spans: Span[]) =>
  [...spans].sort((a, b) => b.start - a.start).reduce((s, sp) => s.slice(0, sp.start) + ' ' + s.slice(sp.end), text)

/** Minúsculas e sem acento, com o mesmo tamanho (as posições continuam valendo). */
const fold = (s: string) =>
  s
    .split('')
    .map((c) => c.normalize('NFD')[0].toLowerCase())
    .join('')
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Palavras genéricas de forma de pagamento → tipo de conta/cartão procurado. */
const METHOD_WORDS: [RegExp, (m: MethodRef) => boolean][] = [
  [/\b(?:(?:no|com|pelo|via)\s+(?:o\s+)?)?(?:cartao\s+de\s+credito|credito|cartao)\b/, (m) => m.kind === 'card'],
  [/\b(?:(?:no|com|pelo|via|em)\s+)?(?:debito|pix|transferencia)\b/, (m) => m.kind === 'account'],
  [/\b(?:(?:em|no|com)\s+)?(?:dinheiro|especie)\b/, (m) => m.accountKind === 'cash' || m.accountKind === 'wallet'],
]

function extractMethod(text: string, methods: MethodRef[], lastId?: string): { id?: string; span?: Span } {
  const folded = fold(text)
  // 1. nome cadastrado ("no Nubank", "pelo Itaú"): o mais longo primeiro
  for (const m of [...methods].sort((a, b) => b.name.length - a.name.length)) {
    const name = fold(m.name).trim()
    if (!name) continue
    const re = new RegExp(String.raw`(?:\b(?:no|na|com o|com a|com|pelo|pela|via)\s+)?(?<![a-z0-9])${escapeRe(name).replace(/\s+/g, '\\s+')}(?![a-z0-9])`)
    const hit = re.exec(folded)
    if (hit) return { id: m.id, span: { start: hit.index, end: hit.index + hit[0].length } }
  }
  // 2. "no crédito", "no débito", "no pix", "em dinheiro"
  for (const [re, fits] of METHOD_WORDS) {
    const hit = re.exec(folded)
    if (!hit) continue
    const options = methods.filter(fits)
    const id = options.find((m) => m.id === lastId)?.id ?? options[0]?.id
    return { id, span: { start: hit.index, end: hit.index + hit[0].length } }
  }
  return {}
}

export function parseEntry(input: string, { today = new Date(), learnedRules = {}, methods = [], lastMethodId }: ParseOptions = {}): ParsedEntry | null {
  const text = input.trim()
  if (!text) return null

  const { id: methodId, span: methodSpan } = extractMethod(text, methods, lastMethodId)
  const noMethod = methodSpan ? cut(text, [methodSpan]) : text
  const { date, span: dateSpan } = extractDate(noMethod, today)
  const rest = dateSpan ? cut(noMethod, [dateSpan]) : noMethod

  let amountCents: number | null = null
  let installments: number[] | undefined
  let amountOptions: number[] | undefined
  let work = rest

  // "3x de 200 reais" / "3 x R$ 200": valor de cada parcela
  const perInstallment = new RegExp(String.raw`\b(\d{1,2})\s*x\s*(?:de\s*)?(?:r\$\s*)?${AMOUNT}(?:\s*(?:reais|real))?`, 'i').exec(work)
  // "600 em 3x" / "600 parcelado em 3 vezes": valor total
  const totalInstallments = new RegExp(String.raw`(?:r\$\s*)?${AMOUNT}(?:\s*(?:reais|real))?\s*(?:parcelad[oa]\s*)?em\s*(\d{1,2})\s*(?:x|vezes)\b`, 'i').exec(work)
  if (perInstallment && Number(perInstallment[1]) >= 2) {
    const n = Number(perInstallment[1])
    const each = toCents(perInstallment[2])
    if (each) {
      installments = Array(n).fill(each)
      amountCents = each * n
      work = cut(work, [{ start: perInstallment.index, end: perInstallment.index + perInstallment[0].length }])
    }
  } else if (totalInstallments && Number(totalInstallments[2]) >= 2) {
    const total = toCents(totalInstallments[1])
    if (total) {
      installments = splitInstallments(total, Number(totalInstallments[2]))
      amountCents = total
      work = cut(work, [{ start: totalInstallments.index, end: totalInstallments.index + totalInstallments[0].length }])
    }
  }

  if (amountCents === null) {
    const numbers = [...work.matchAll(new RegExp(String.raw`(r\$\s*)?${AMOUNT}(?!\d)(\s*(?:reais|real|conto|pila)\b)?`, 'gi'))]
      .map((m) => ({ m, cents: toCents(m[2]), marked: !!(m[1] || m[3]) }))
      .filter((x): x is typeof x & { cents: number } => !!x.cents)
    if (!numbers.length) return null
    const marked = numbers.filter((x) => x.marked)
    const chosen = marked.at(-1) ?? numbers.at(-1)!
    // Dois números ou mais e nenhum marcado como dinheiro: pergunta qual é o valor.
    if (!marked.length && numbers.length > 1) amountOptions = numbers.map((x) => x.cents)
    amountCents = chosen.cents
    work = cut(work, [{ start: chosen.m.index, end: chosen.m.index + chosen.m[0].length }])
  }

  const type: EntryType = INCOME.test(text) ? 'income' : 'expense'
  let clean = work
    .replace(/\b(reais|real|conto|pila|r\$)\b/gi, ' ')
    .replace(/^\s*(gastei|paguei|comprei|recebi|registre|registrar|lan[cç]ar|lance)\b/i, ' ')
    .replace(/\b(parcelad[oa])\b/gi, ' ')
    .replace(/\s+(de|com|no|na|em|do|da)\s*$/i, ' ')
    .replace(/^\s*(de|com|no|na|em|do|da)\s+/i, ' ')
    .replace(/[.!]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
  // sobras de pontuação nas pontas ("Uber -" depois de tirar o valor)
  clean = clean.replace(/^[\s\-–—:;,|]+|[\s\-–—:;,|]+$/g, '').replace(/\s+(de|com|no|na|em|do|da)$/i, '')
  const split = type === 'expense' ? splitPlace(clean) : { item: clean.replace(/[-–—:|]+/g, ' ').replace(/\s+/g, ' ') }
  const place = split.place ? properName(split.place) : undefined
  const described = place ? `${split.item} ${place}` : split.item
  const description = properName(split.item) || (type === 'income' ? 'Entrada' : 'Despesa')

  const key = merchantKey(place ?? description)
  const learned = key ? learnedRules[key] : undefined
  // a categoria olha só a descrição (sem valor, data e forma de pagamento): "Academia 99" não é o app 99
  const rule = CATEGORY_RULES.find(([, re]) => re.test(described))
  const category = learned ?? (rule ? rule[0] : type === 'income' ? 'Receitas' : 'Outros')

  return {
    description: description.slice(0, 120),
    ...(place ? { place: place.slice(0, 120) } : {}),
    amountCents,
    type,
    category,
    date,
    ...(installments ? { installments } : {}),
    ...(amountOptions ? { amountOptions } : {}),
    ...(learned ? { learned: true } : {}),
    ...(methodId ? { methodId } : {}),
  }
}

