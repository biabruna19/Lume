import { ArrowDownLeft, ArrowUpRight, HandCoins, MessageCircle, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { EmptyState } from '@/components/ui/empty-state'
import { Field } from '@/components/ui/field'
import { BackLink, PageHeader, SectionTitle } from '@/components/ui/page-header'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { loansStore, loanTotals, isOpen, paidCents, remainingCents, useLoans, type Loan, type LoanDirection } from '@/features/finance/loans-store'
import { parseMoneyInput } from '@/features/finance/money-input'
import { daysBetween, dayOf, type Day } from '@/features/planner/days'
import { whatsappUrl } from '@/lib/share'
import { formatCents } from '@/lib/money'

const centsToInput = (c: number) => (c / 100).toFixed(2).replace('.', ',')
const br = (d: Day) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

function dueText(l: Loan, today: Day) {
  if (!l.dueOn) return null
  const n = daysBetween(today, l.dueOn)
  if (n < 0) return { text: `Combinado para ${br(l.dueOn)} · passou`, late: true }
  if (n === 0) return { text: 'Combinado para hoje', late: true }
  if (n === 1) return { text: 'Combinado para amanhã', late: false }
  return { text: `Combinado para ${br(l.dueOn)}`, late: false }
}

/** Mensagem pronta para lembrar a pessoa (o app só abre o WhatsApp; quem envia é você). */
const chargeText = (l: Loan) =>
  `Oi, ${l.person}! Passando para lembrar ${l.description ? `do ${l.description} ` : ''}de ${formatCents(remainingCents(l))}${l.dueOn ? `, que combinamos para ${br(l.dueOn)}` : ''}. Valeu!`

/** Dívidas e empréstimos: quem te deve, quem você deve, pagamentos parciais e lembrete. */
export function LoansPage() {
  const loans = useLoans()
  const [today] = useState(() => dayOf(new Date()))
  const [editing, setEditing] = useState<{ loan?: Loan } | null>(null)
  const [paying, setPaying] = useState<Loan | null>(null)
  const totals = loanTotals(loans)
  const open = loans.filter(isOpen)
  const settled = loans.filter((l) => !isOpen(l))

  return (
    <div className="space-y-6">
      <BackLink to="/financas" label="Finanças" />
      <PageHeader
        title="Dívidas e empréstimos"
        action={
          <button type="button" onClick={() => setEditing({})} aria-label="Novo registro" className="lume-grad-button grid size-11 shrink-0 place-items-center rounded-full text-white shadow-[var(--lume-shadow-glow)] transition active:scale-95">
            <Plus className="size-5" aria-hidden />
          </button>
        }
      />

      {loans.length ? (
        <div className="grid grid-cols-2 gap-3">
          <LumeSurface radius="lg" className="space-y-1 p-4">
            <p className="flex items-center gap-1.5 text-lume-aux text-fg-3"><ArrowDownLeft className="size-3.5" aria-hidden /> Te devem</p>
            <p className="text-lume-card font-semibold text-[var(--lume-chart-income)]">{formatCents(totals.owedToMe)}</p>
          </LumeSurface>
          <LumeSurface radius="lg" className="space-y-1 p-4">
            <p className="flex items-center gap-1.5 text-lume-aux text-fg-3"><ArrowUpRight className="size-3.5" aria-hidden /> Você deve</p>
            <p className="text-lume-card font-semibold">{formatCents(totals.iOwe)}</p>
          </LumeSurface>
        </div>
      ) : null}

      {open.length ? (
        <section className="space-y-3">
          <SectionTitle>Em aberto</SectionTitle>
          <ul className="space-y-2">
            {open.map((l) => (
              <LoanRow key={l.id} loan={l} today={today} onEdit={() => setEditing({ loan: l })} onPay={() => setPaying(l)} />
            ))}
          </ul>
        </section>
      ) : null}

      {settled.length ? (
        <section className="space-y-3">
          <SectionTitle>Quitados</SectionTitle>
          <ul className="space-y-2">
            {settled.map((l) => (
              <LoanRow key={l.id} loan={l} today={today} onEdit={() => setEditing({ loan: l })} />
            ))}
          </ul>
        </section>
      ) : null}

      {!loans.length ? (
        <EmptyState icon={HandCoins} title="Nada registrado" description="Anote quem te deve e quem você deve. O LUME lembra no dia combinado." />
      ) : null}

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing?.loan ? 'Editar' : 'Novo registro'}>
        {editing ? <LoanForm loan={editing.loan} today={today} onDone={() => setEditing(null)} /> : null}
      </Sheet>
      <Sheet open={!!paying} onClose={() => setPaying(null)} title="Registrar pagamento">
        {paying ? <PayForm loan={paying} onDone={() => setPaying(null)} /> : null}
      </Sheet>
    </div>
  )
}

function LoanRow({ loan: l, today, onEdit, onPay }: { loan: Loan; today: Day; onEdit: () => void; onPay?: () => void }) {
  const due = isOpen(l) ? dueText(l, today) : null
  const paid = paidCents(l)
  const pct = Math.min(100, Math.round((paid * 100) / l.amountCents))
  const lent = l.direction === 'lent'
  return (
    <li className="rounded-[var(--lume-radius-md)] border border-line bg-surface p-4">
      <button type="button" onClick={onEdit} className="flex w-full items-start gap-3 text-left" aria-label={`Editar ${lent ? 'empréstimo para' : 'dívida com'} ${l.person}`}>
        <span className={`grid size-10 shrink-0 place-items-center rounded-full ${lent ? 'bg-[color-mix(in_oklab,var(--lume-chart-income)_18%,transparent)] text-[var(--lume-chart-income)]' : 'bg-accent-soft text-accent-2'}`}>
          {lent ? <ArrowDownLeft className="size-5" aria-hidden /> : <ArrowUpRight className="size-5" aria-hidden />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lume-card font-medium">{lent ? `${l.person} te deve` : `Você deve a ${l.person}`}</span>
          <span className="block truncate text-lume-aux text-fg-3">{l.description || (lent ? 'Empréstimo' : 'Dívida')} · desde {br(l.startedOn)}</span>
          {due ? <span className={`block text-lume-aux ${due.late ? 'text-warning' : 'text-fg-2'}`}>{due.text}</span> : null}
        </span>
        <span className="text-right">
          <span className="block text-lume-card font-semibold">{formatCents(isOpen(l) ? remainingCents(l) : l.amountCents)}</span>
          {paid && isOpen(l) ? <span className="block text-lume-aux text-fg-3">de {formatCents(l.amountCents)}</span> : null}
          {!isOpen(l) ? <span className="block text-lume-aux text-success">Quitado</span> : null}
        </span>
      </button>
      {paid && isOpen(l) ? (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Quanto já foi pago">
          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
      ) : null}
      {onPay ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={onPay} className="min-h-9 rounded-full border border-line px-3 text-lume-aux font-medium text-fg-2 hover:bg-surface-2">
            {lent ? 'Recebi' : 'Paguei'}
          </button>
          {lent ? (
            <a href={whatsappUrl(chargeText(l))} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-lume-aux font-medium text-fg-2 hover:bg-surface-2">
              <MessageCircle className="size-3.5" aria-hidden /> Lembrar no WhatsApp
            </a>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

function LoanForm({ loan, today, onDone }: { loan?: Loan; today: Day; onDone: () => void }) {
  const [direction, setDirection] = useState<LoanDirection>(loan?.direction ?? 'lent')
  const [person, setPerson] = useState(loan?.person ?? '')
  const [amount, setAmount] = useState(loan ? centsToInput(loan.amountCents) : '')
  const [description, setDescription] = useState(loan?.description ?? '')
  const [startedOn, setStartedOn] = useState(loan?.startedOn ?? today)
  const [dueOn, setDueOn] = useState(loan?.dueOn ?? '')
  const [error, setError] = useState<string | null>(null)
  const parsed = parseMoneyInput(amount)
  const cents = parsed && parsed > 0 ? parsed : null

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!cents || !person.trim()) return
    const input = { direction, person, amountCents: cents, description, startedOn, dueOn: dueOn || null }
    try {
      if (loan) loansStore.update(loan.id, input)
      else loansStore.add(input)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
    }
  }

  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo">
        {(['lent', 'borrowed'] as const).map((d) => (
          <button key={d} type="button" role="radio" aria-checked={direction === d} onClick={() => setDirection(d)}
            className={`min-h-11 rounded-full border text-lume-body font-medium transition ${direction === d ? 'border-accent bg-accent-soft text-fg' : 'border-line text-fg-2 hover:bg-surface-2'}`}>
            {d === 'lent' ? 'Emprestei' : 'Peguei emprestado'}
          </button>
        ))}
      </div>
      <Field label={direction === 'lent' ? 'Para quem' : 'De quem'} value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Ex.: Ana" maxLength={60} required />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor (R$)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" required />
        <Field label="Quando" type="date" value={startedOn} onChange={(e) => setStartedOn(e.target.value)} required />
      </div>
      <Field label="Combinado para (opcional)" type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} hint="O LUME avisa no dia." />
      <Field label="Observação (opcional)" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex.: conserto do carro" maxLength={120} />
      {error ? <p role="alert" className="text-lume-aux text-danger">{error}</p> : null}
      <LumeButton type="submit" className="w-full" disabled={!cents || !person.trim()}>Salvar</LumeButton>
      {loan ? (
        isOpen(loan) ? (
          <LumeButton variant="link" className="w-full" onClick={() => { loansStore.settle(loan.id); onDone() }}>Marcar como quitado</LumeButton>
        ) : (
          <LumeButton variant="link" className="w-full" onClick={() => { loansStore.reopen(loan.id); onDone() }}>Reabrir</LumeButton>
        )
      ) : null}
      {loan ? (
        <LumeButton variant="link" className="w-full !text-[var(--lume-danger)]" onClick={() => { loansStore.remove([loan.id]); onDone() }}>
          <Trash2 className="size-4" aria-hidden /> Excluir
        </LumeButton>
      ) : null}
    </form>
  )
}

function PayForm({ loan, onDone }: { loan: Loan; onDone: () => void }) {
  const left = remainingCents(loan)
  const [amount, setAmount] = useState(centsToInput(left))
  const parsed = parseMoneyInput(amount)
  const cents = parsed && parsed > 0 ? Math.min(parsed, left) : null
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!cents) return
    loansStore.pay(loan.id, cents)
    onDone()
  }
  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <p className="text-lume-body text-fg-2">Falta {formatCents(left)}. Pode ser uma parte.</p>
      <Field label="Valor (R$)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required />
      <LumeButton type="submit" className="w-full" disabled={!cents}>Salvar</LumeButton>
    </form>
  )
}
