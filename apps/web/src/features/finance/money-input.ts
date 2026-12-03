import { formatCents } from '@/lib/money'

import { toCents } from './parse-entry'

/** Centavos → texto do campo ("1.234,56"; negativo com "-"). */
export const centsToInput = (c: number) => formatCents(c).replace(/R\$\s?/, '').trim()

/** Texto do campo → centavos inteiros. `allowNegative` para saldo de conta (cheque especial). */
export function parseMoneyInput(raw: string, { allowNegative = false } = {}): number | null {
  const t = raw.replace(/R\$\s*/i, '').replace(/\s+/g, '')
  const negative = allowNegative && t.startsWith('-')
  if (t === '0' || t === '-0' || /^-?0(,0{1,2})?$/.test(t)) return 0
  const cents = toCents(negative ? t.slice(1) : t)
  if (cents === null) return null
  return negative ? -cents : cents
}
