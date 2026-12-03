import { useState, type FormEvent } from 'react'

import { Field, SelectField } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'

import { usePaymentMethods } from './accounts-store'
import { parseMoneyInput } from './money-input'
import { isoDate } from './parse-entry'
import { transactionsStore } from './transactions-store'

/** Transferência entre contas próprias: não é entrada nem despesa. */
export function TransferSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Transferir entre contas">
      {open ? <TransferForm onDone={onClose} /> : null}
    </Sheet>
  )
}

function TransferForm({ onDone }: { onDone: () => void }) {
  const accounts = usePaymentMethods().filter((m) => m.kind === 'account')
  const [fromId, setFromId] = useState(accounts[0]?.id ?? '')
  const [toId, setToId] = useState(accounts[1]?.id ?? '')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(() => isoDate(new Date()))
  const parsed = parseMoneyInput(amount)
  const cents = parsed && parsed > 0 ? parsed : null
  const same = !!fromId && fromId === toId
  const valid = !!cents && !!fromId && !!toId && !same && /^\d{4}-\d{2}-\d{2}$/.test(date)
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    const to = accounts.find((a) => a.id === toId)!
    transactionsStore.addTransfer({ fromId, toId, amountCents: cents!, date, description: `Transferência para ${to.name}` })
    onDone()
  }
  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <p className="text-lume-body text-fg-2">Mover dinheiro entre suas contas não conta como entrada nem como despesa.</p>
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="De" value={fromId} onChange={(e) => setFromId(e.target.value)}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </SelectField>
        <SelectField label="Para" value={toId} onChange={(e) => setToId(e.target.value)} hint={same ? 'Escolha outra conta' : undefined}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </SelectField>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor (R$)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" required />
        <Field label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </div>
      <LumeButton type="submit" className="w-full" disabled={!valid}>Transferir</LumeButton>
    </form>
  )
}
