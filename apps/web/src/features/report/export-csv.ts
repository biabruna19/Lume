import type { PaymentMethod } from '@/features/finance/accounts-store'
import { isoDate } from '@/features/finance/parse-entry'
import type { Transaction } from '@/features/finance/transactions-store'

/** Centavos → "1234,56" (sem float; negativo com "-"). */
const csvAmount = (cents: number) => `${cents < 0 ? '-' : ''}${Math.trunc(Math.abs(cents) / 100)},${String(Math.abs(cents) % 100).padStart(2, '0')}`
const cell = (v: string) => {
  // evita fórmulas ao abrir na planilha (=, +, -, @) e escapa aspas
  const safe = /^[=+\-@\t\r]/.test(v) && !/^-\d+,\d{2}$/.test(v) ? `'${v}` : v
  return /[;"\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** Extrato em CSV para Excel/Planilhas em português: separador ";" e vírgula decimal. */
export function statementCsv(txs: Transaction[], methods: PaymentMethod[]): string {
  const name = new Map(methods.map((m) => [m.id, m.kind === 'card' ? `Cartão ${m.name}` : m.name]))
  const header = ['Data', 'Descrição', 'Categoria', 'Tipo', 'Valor (R$)', 'Conta/cartão', 'Parcela']
  const typeLabel = { expense: 'Despesa', income: 'Entrada', transfer: 'Transferência', payment: 'Pagamento de fatura' } as const
  const rows = txs.map((t) => {
    const [y, m, d] = isoDate(new Date(t.occurredAt)).split('-')
    return [
      `${d}/${m}/${y}`,
      t.description,
      t.category,
      typeLabel[t.type],
      // movimentos: valor sem sinal (não são entrada nem saída do seu dinheiro total)
      csvAmount(t.type === 'expense' ? -t.amountCents : t.amountCents),
      [(t.methodId && name.get(t.methodId)) || '', (t.toMethodId && name.get(t.toMethodId)) || ''].filter(Boolean).join(' → '),
      t.installment ? `${t.installment.number}/${t.installment.count}` : '',
    ]
  })
  // BOM: o Excel reconhece os acentos (UTF-8)
  return '﻿' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n'
}

export function downloadText(filename: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
