/**
 * Leitura de extratos OFX (o arquivo que os bancos exportam em "Exportar extrato").
 * Funciona sem provedor e sem internet: o arquivo é lido aqui no aparelho.
 * Aceita OFX 1.x (SGML, tags sem fechamento) e 2.x (XML), de conta e de cartão.
 * Valores viram centavos inteiros pelo texto (sem ponto flutuante).
 */
import type { Day } from '@/features/planner/days'

export type OfxTransaction = {
  /** Chave estável: o banco + a conta + o FITID (id da movimentação no banco). */
  key: string
  direction: 'debit' | 'credit'
  amountCents: number
  description: string
  /** Data da compra (DTUSER) ou, sem ela, a de processamento. */
  purchaseOn: Day
  /** Data de processamento bancário (DTPOSTED). */
  postedOn: Day
}

export type OfxAccount = {
  kind: 'checking' | 'savings' | 'credit_card'
  bankId: string
  /** Só os 4 últimos dígitos, para mostrar. */
  numberHint: string
  balanceCents: number | null
  balanceOn: Day | null
  transactions: OfxTransaction[]
}

export class OfxError extends Error {}

/** Limite do arquivo (extratos de vários anos cabem com folga). */
export const OFX_MAX_BYTES = 5 * 1024 * 1024

/** Bytes do arquivo → texto, respeitando o cabeçalho (muitos bancos usam Windows-1252). */
export function decodeOfx(bytes: Uint8Array): string {
  const head = new TextDecoder('ascii').decode(bytes.slice(0, 400)).toUpperCase()
  if (/CHARSET:\s*(1252|ISO-8859-1|LATIN)/.test(head)) return new TextDecoder('windows-1252').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

const tag = (block: string, name: string): string | null => {
  const m = new RegExp(`<${name}>([^<\\r\\n]*)`, 'i').exec(block)
  const v = m?.[1].trim()
  return v ? decodeEntities(v) : null
}
const decodeEntities = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')

/** "-80.00", "-80,00", "+1234.5", "1.234,56" → centavos com sinal. */
export function ofxAmountToCents(raw: string): number | null {
  const s = raw.replace(/\s/g, '').replace(/^\+/, '')
  const m = /^(-?)(\d[\d.,]*)$/.exec(s)
  if (!m) return null
  const body = m[2]
  const sep = Math.max(body.lastIndexOf('.'), body.lastIndexOf(','))
  const intPart = (sep < 0 ? body : body.slice(0, sep)).replace(/[.,]/g, '')
  const decPart = sep < 0 ? '' : body.slice(sep + 1)
  if (!/^\d+$/.test(intPart) || !/^\d*$/.test(decPart)) return null
  let cents = Number(intPart) * 100 + Number((decPart + '00').slice(0, 2))
  if (decPart.length > 2 && Number(decPart[2]) >= 5) cents += 1
  if (!Number.isSafeInteger(cents)) return null
  return m[1] ? -cents : cents
}

/** "20261201120000[-3:BRT]" ou "20261201" → "2026-12-01". */
export function ofxDate(raw: string | null): Day | null {
  const m = raw ? /^(\d{4})(\d{2})(\d{2})/.exec(raw) : null
  if (!m) return null
  const [, y, mo, d] = m
  const date = new Date(Number(y), Number(mo) - 1, Number(d))
  if (date.getMonth() !== Number(mo) - 1 || date.getDate() !== Number(d)) return null
  return `${y}-${mo}-${d}`
}

const blocks = (text: string, open: string, ends: string[]) => {
  const re = new RegExp(`<${open}>([\\s\\S]*?)(?=${[`</${open}>`, `<${open}>`, ...ends].join('|')}|$)`, 'gi')
  return [...text.matchAll(re)].map((m) => m[1])
}

/** Lê o arquivo inteiro. Lança OfxError se não for um extrato OFX. */
export function parseOfx(text: string): OfxAccount[] {
  if (!/<OFX>/i.test(text)) throw new OfxError('Este arquivo não parece um extrato OFX.')
  const statements = [
    ...blocks(text, 'STMTRS', ['</STMTTRNRS>']).map((b) => ({ b, card: false })),
    ...blocks(text, 'CCSTMTRS', ['</CCSTMTTRNRS>']).map((b) => ({ b, card: true })),
  ]
  if (!statements.length) throw new OfxError('Não encontrei movimentações neste arquivo.')

  return statements.map(({ b, card }) => {
    const bankId = tag(b, 'BANKID') ?? (card ? 'cartao' : 'banco')
    const acctId = tag(b, 'ACCTID') ?? 'conta'
    const acctType = (tag(b, 'ACCTTYPE') ?? '').toUpperCase()
    const kind: OfxAccount['kind'] = card ? 'credit_card' : acctType === 'SAVINGS' ? 'savings' : 'checking'
    const ledger = blocks(b, 'LEDGERBAL', ['</STMTRS>', '</CCSTMTRS>'])[0] ?? ''
    const bal = tag(ledger, 'BALAMT')
    const balanceCents = bal ? ofxAmountToCents(bal) : null
    const seen = new Map<string, number>()
    const transactions: OfxTransaction[] = []
    for (const t of blocks(b, 'STMTTRN', ['</BANKTRANLIST>'])) {
      const cents = ofxAmountToCents(tag(t, 'TRNAMT') ?? '')
      const postedOn = ofxDate(tag(t, 'DTPOSTED'))
      if (!cents || !postedOn) continue
      const memo = tag(t, 'MEMO')
      const name = tag(t, 'NAME')
      const description = (memo && name && !memo.toLowerCase().includes(name.toLowerCase()) && !name.toLowerCase().includes(memo.toLowerCase()) ? `${name} ${memo}` : (memo ?? name ?? '')).replace(/\s+/g, ' ').trim().slice(0, 200) || 'Movimentação'
      // sem FITID: data + valor + descrição (e a ordem, para iguais no mesmo dia)
      const fit = tag(t, 'FITID') ?? `${postedOn}:${cents}:${description.toLowerCase()}`
      const n = (seen.get(fit) ?? 0) + 1
      seen.set(fit, n)
      transactions.push({
        key: `ofx:${bankId}:${acctId}:${fit}${n > 1 ? `#${n}` : ''}`.slice(0, 200),
        direction: cents < 0 ? 'debit' : 'credit',
        amountCents: Math.abs(cents),
        description,
        purchaseOn: ofxDate(tag(t, 'DTUSER')) ?? postedOn,
        postedOn,
      })
    }
    return { kind, bankId, numberHint: acctId.replace(/\D/g, '').slice(-4), balanceCents, balanceOn: ofxDate(tag(ledger, 'DTASOF')), transactions }
  })
}
