/**
 * Interpreta um lançamento escrito em linguagem natural, como
 * "Mc Donalds - 80 reais", "Uber 23,50" ou "Recebi 1.800 salário".
 *
 * Valores sempre em centavos inteiros (sem float): a parte inteira e a
 * decimal são lidas como texto e combinadas com aritmética inteira.
 */
export type EntryType = 'expense' | 'income'

export type ParsedEntry = {
  description: string
  amountCents: number
  type: EntryType
  category: string
}

const INCOME = /\b(recebi|recebido|receb[ie]mento|sal[aá]rio|entrada|ganhei|rendimento|reembolso|freela)\b/i

/** Palavras-chave → categoria. A primeira que casar vence. */
const CATEGORY_RULES: [string, RegExp][] = [
  ['Alimentação', /\b(mc ?donald'?s?|burger|ifood|restaurante|lanche|pizza|padaria|mercado|supermercado|caf[eé]|almo[cç]o|jantar|a[cç]ougue|feira)\b/i],
  ['Transporte', /\b(uber|99|t[aá]xi|gasolina|combust[ií]vel|[oô]nibus|metr[oô]|estacionamento|ped[aá]gio)\b/i],
  ['Moradia', /\b(aluguel|condom[ií]nio|luz|energia|[aá]gua|internet|g[aá]s|iptu)\b/i],
  ['Saúde', /\b(farm[aá]cia|rem[eé]dio|m[eé]dico|consulta|exame|academia|dentista|plano de sa[uú]de)\b/i],
  ['Lazer', /\b(cinema|netflix|spotify|show|bar|viagem|passeio|jogo|streaming)\b/i],
  ['Educação', /\b(curso|faculdade|escola|livro|mensalidade)\b/i],
  ['Compras', /\b(roupa|loja|shopping|presente|amazon|shopee|mercado livre)\b/i],
  ['Salário', /\b(sal[aá]rio)\b/i],
]

const NUMBER = /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?!\d)/gi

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

export function parseEntry(input: string): ParsedEntry | null {
  const text = input.trim()
  if (!text) return null
  const matches = [...text.matchAll(NUMBER)]
  const last = matches.at(-1)
  if (!last) return null
  const amountCents = toCents(last[1])
  if (!amountCents) return null

  const type: EntryType = INCOME.test(text) ? 'income' : 'expense'
  const description = (text.slice(0, last.index) + ' ' + text.slice(last.index! + last[0].length))
    .replace(/\b(reais|real|r\$)\b/gi, ' ')
    .replace(/^\s*(gastei|paguei|comprei|recebi)\b/i, ' ')
    .replace(/\s+(de|com|no|na|em)\s*$/i, ' ')
    .replace(/[-–—:|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const rule = CATEGORY_RULES.find(([, re]) => re.test(text))
  const category = rule ? rule[0] : type === 'income' ? 'Receitas' : 'Outros'
  return { description: description ? description[0].toUpperCase() + description.slice(1) : type === 'income' ? 'Entrada' : 'Despesa', amountCents, type, category }
}
