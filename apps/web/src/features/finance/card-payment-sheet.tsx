import { useState, type FormEvent } from 'react'

import { Field, SelectField } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'
import { formatCents } from '@/lib/money'

import { usePaymentMethods, type CreditCard } from './accounts-store'
import type { CardStatement } from './card-cycle'
import { centsToInput, parseMoneyInput } from './money-input'
import { isoDate } from './parse-entry'
import { transactionsStore } from './transactions-store'

/** Registrar o pagamento (total ou parcial) de uma fatura. Não é despesa: as compras já foram contadas. */
export function CardPaymentSheet({ card, statement, title, onClose }: { card: CreditCard; statement: CardStatement | null; title: string; onClose: () => void }) {
  return (
    <Sheet open={!!statement} onClose={onClose} title="Pagar fatura">
      {statement ? <PaymentForm key={statement.key} card={card} statement={statement} title={title} onDone={onClose} /> : null}
    </Sheet>
  )
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
/** "2026-12-05" → "dez/26" (mês do vencimento, como os bancos chamam a fatura). */
const shortMonth = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]}/${iso.slice(2, 4)}`

function PaymentForm({ card, statement, title, onDone }: { card: CreditCard; statement: CardStatement; title: string; onDone: () => void }) {
  const accounts = usePaymentMethods().filter((m) => m.kind === 'account')
  const [amount, setAmount] = useState(centsToInput(statement.remainingCents))
  const [date, setDate] = useState(() => isoDate(new Date()))
  // conta que paga a fatura; sem ela, a única conta corrente (se houver só uma)
  const checking = accounts.filter((a) => a.kind === 'account' && a.accountKind === 'checking')
  const [fromId, setFromId] = useState(
    card.payAccountId && accounts.some((a) => a.id === card.payAccountId) ? card.payAccountId : checking.length === 1 ? checking[0].id : '',
  )
  const parsed = parseMoneyInput(amount)
  const cents = parsed && parsed > 0 ? parsed : null
  const valid = !!cents && /^\d{4}-\d{2}-\d{2}$/.test(date)

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    transactionsStore.addCardPayment({ cardId: card.id, statement: statement.key, fromId: fromId || undefined, amountCents: cents!, date, description: `Fatura ${card.name} ${shortMonth(statement.dueOn)}` })
    onDone()
  }

  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <p className="text-lume-body text-fg-2">
        Fatura de {title}: falta pagar <b className="font-semibold text-fg">{formatCents(statement.remainingCents)}</b>. O pagamento não conta como despesa, porque as compras já
        foram contadas.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor pago (R$)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required hint={cents ? undefined : 'Ex.: 755,70'} />
        <Field label="Data do pagamento" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </div>
      {accounts.length ? (
        <SelectField label="Pago com" value={fromId} onChange={(e) => setFromId(e.target.value)}>
          <option value="">Não informar</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </SelectField>
      ) : null}
      <LumeButton type="submit" className="w-full" disabled={!valid}>Registrar pagamento</LumeButton>
    </form>
  )
}
