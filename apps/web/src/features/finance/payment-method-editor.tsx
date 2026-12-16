import { CreditCard as CardIcon, Trash2, Wallet } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Field, SelectField } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'

import { accountKindLabel, accountsStore, usePaymentMethods, type AccountKind, type MoneyAccount, type PaymentMethod } from './accounts-store'
import { accountBalanceCents } from './card-cycle'
import { centsToInput, parseMoneyInput } from './money-input'
import { accountIcon, KINDS, namePlaceholder, removePaymentMethod } from './payment-methods'
import { useTransactions } from './transactions-store'

type Target = { mode: 'new' } | { mode: 'edit'; id: string }

/** Folha de cadastro/edição de conta ou cartão. */
export function PaymentMethodSheet({ target, onClose }: { target: Target | null; onClose: () => void }) {
  const methods = usePaymentMethods()
  const editing = target?.mode === 'edit' ? methods.find((m) => m.id === target.id) : undefined
  const open = !!target && (target.mode === 'new' || !!editing)
  return (
    <Sheet open={open} onClose={onClose} title={editing ? (editing.kind === 'card' ? 'Editar cartão' : 'Editar conta') : 'Nova conta ou cartão'}>
      {open ? <MethodForm key={editing?.id ?? 'new'} editing={editing} accounts={methods.filter((m): m is MoneyAccount => m.kind === 'account')} onDone={onClose} /> : null}
    </Sheet>
  )
}

function MethodForm({ editing, accounts, onDone }: { editing?: PaymentMethod; accounts: MoneyAccount[]; onDone: () => void }) {
  const txs = useTransactions()
  const [kind, setKind] = useState<PaymentMethod['kind']>(editing?.kind ?? 'account')
  const [name, setName] = useState(editing?.name ?? '')
  // conta
  const acc = editing?.kind === 'account' ? editing : undefined
  const [accountKind, setAccountKind] = useState<AccountKind>(acc?.accountKind ?? 'checking')
  const flows = acc ? accountBalanceCents(acc, txs) - acc.openingBalanceCents : 0
  const [balance, setBalance] = useState(acc ? centsToInput(acc.openingBalanceCents + flows) : '')
  // cartão
  const card = editing?.kind === 'card' ? editing : undefined
  const [limit, setLimit] = useState(card?.limitCents != null ? centsToInput(card.limitCents) : '')
  const [closingDay, setClosingDay] = useState(card ? String(card.closingDay) : '')
  const [dueDay, setDueDay] = useState(card ? String(card.dueDay) : '')
  const [payAccountId, setPayAccountId] = useState(card?.payAccountId ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const balanceCents = balance.trim() ? parseMoneyInput(balance, { allowNegative: true }) : 0
  const limitCents = limit.trim() ? parseMoneyInput(limit) : null
  const day = (v: string) => (/^\d{1,2}$/.test(v) && Number(v) >= 1 && Number(v) <= 31 ? Number(v) : null)
  const valid =
    name.trim().length > 0 &&
    (kind === 'account' ? balanceCents !== null : (!limit.trim() || limitCents !== null) && day(closingDay) !== null && day(dueDay) !== null)

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    if (kind === 'account') {
      // a pessoa informa o saldo de hoje; guardamos o saldo antes dos lançamentos
      const data = { name, accountKind, openingBalanceCents: balanceCents! - flows }
      if (acc) accountsStore.update(acc.id, data)
      else accountsStore.addAccount(data)
    } else {
      const data = { name, limitCents, closingDay: day(closingDay)!, dueDay: day(dueDay)!, payAccountId: payAccountId || null }
      if (card) accountsStore.update(card.id, data)
      else accountsStore.addCard(data)
    }
    onDone()
  }

  const linked = editing ? txs.filter((t) => t.methodId === editing.id).length : 0

  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      {editing ? null : (
        <div role="radiogroup" aria-label="O que cadastrar" className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface-2 p-1">
          {(['account', 'card'] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
              className={`flex min-h-10 items-center justify-center gap-1.5 rounded-full text-lume-body font-medium transition ${kind === k ? 'bg-accent text-on-accent' : 'text-fg-2'}`}>
              {k === 'account' ? <Wallet className="size-4" aria-hidden /> : <CardIcon className="size-4" aria-hidden />}
              {k === 'account' ? 'Conta' : 'Cartão de crédito'}
            </button>
          ))}
        </div>
      )}

      {kind === 'account' ? (
        <>
          <fieldset>
            <legend className="mb-2.5 text-lume-body font-medium">Tipo</legend>
            <div className="flex flex-wrap gap-2">
              {KINDS.map((k) => {
                const Icon = accountIcon[k]
                return (
                  <button key={k} type="button" aria-pressed={accountKind === k} onClick={() => setAccountKind(k)}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-lume-body transition ${accountKind === k ? 'border-accent bg-accent-soft text-fg' : 'border-line text-fg-2 hover:text-fg'}`}>
                    <Icon className="size-4" aria-hidden />
                    {accountKindLabel[k]}
                  </button>
                )
              })}
            </div>
          </fieldset>
          <Field label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={namePlaceholder[accountKind]} required />
          <Field label="Saldo atual (R$)" inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0,00"
            hint={balanceCents === null ? 'Ex.: 1.500,00 ou -200 (cheque especial)' : 'Seu dinheiro no débito hoje. Compras no crédito só saem daqui quando a fatura é paga.'} />
        </>
      ) : (
        <>
          <Field label="Nome do cartão" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Ex.: Nubank, Inter, Itaú Click" required />
          <Field label="Limite (R$)" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="Opcional"
            hint={limit.trim() && limitCents === null ? 'Ex.: 5.000' : undefined} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fecha no dia" inputMode="numeric" value={closingDay} onChange={(e) => setClosingDay(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="Ex.: 3" required
              hint={closingDay && day(closingDay) === null ? 'De 1 a 31' : undefined} />
            <Field label="Vence no dia" inputMode="numeric" value={dueDay} onChange={(e) => setDueDay(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="Ex.: 10" required
              hint={dueDay && day(dueDay) === null ? 'De 1 a 31' : undefined} />
          </div>
          <p className="-mt-2 text-lume-aux text-fg-3">Compras a partir do dia do fechamento entram na fatura seguinte.</p>
          {accounts.length ? (
            <SelectField label="Conta que paga a fatura" value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)}>
              <option value="">Não informar</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </SelectField>
          ) : null}
        </>
      )}

      <LumeButton type="submit" className="w-full" disabled={!valid}>{editing ? 'Salvar' : 'Cadastrar'}</LumeButton>
      {editing ? (
        <div className="space-y-1 text-center">
          {confirmDelete ? (
            <>
              <p className="text-lume-body text-fg-2">
                {linked ? `${linked} lançamento${linked > 1 ? 's continuam' : ' continua'} salvo${linked > 1 ? 's' : ''}, só sem ${editing.kind === 'card' ? 'este cartão' : 'esta conta'}.` : 'Nenhum lançamento usa este cadastro.'}
              </p>
              <div className="flex justify-center gap-1">
                <LumeButton variant="link" onClick={() => setConfirmDelete(false)}>Cancelar</LumeButton>
                <LumeButton variant="link" className="!text-[var(--lume-danger)]" onClick={() => { removePaymentMethod(editing.id); onDone() }}>
                  Confirmar exclusão
                </LumeButton>
              </div>
            </>
          ) : (
            <LumeButton variant="link" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="size-4" aria-hidden /> Excluir {editing.kind === 'card' ? 'cartão' : 'conta'}
            </LumeButton>
          )}
        </div>
      ) : null}
    </form>
  )
}
