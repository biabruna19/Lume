import { Check, ChevronRight, X } from 'lucide-react'
import { Link } from 'react-router'

import { describeAction } from './actions'
import type { ActionCard } from './chat-store'
import { cancelCard, confirmCard } from './controller'

/** Cartão de confirmação: nada é salvo até tocar em Confirmar. */
export function ActionCardView({ messageId, card, now }: { messageId: string; card: ActionCard; now: Date }) {
  const d = describeAction(card.action, now)
  const pending = card.status === 'pending'
  return (
    <div className={`rounded-[var(--lume-radius-md)] border px-3.5 py-3 ${pending ? 'border-[color-mix(in_oklab,var(--accent-3)_35%,transparent)] bg-[color-mix(in_oklab,var(--accent)_9%,var(--surface))]' : 'border-line bg-surface'}`}>
      <p className="text-lume-aux font-semibold uppercase tracking-wide text-accent-2">{d.title}</p>
      <p className="mt-1 text-lume-card font-medium">{d.lines[0]}</p>
      {d.lines[1] ? <p className="text-lume-body text-fg-2">{d.lines[1]}</p> : null}
      {pending ? (
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => confirmCard(messageId, card)} className="lume-grad-button inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-lume-body font-medium text-white active:scale-[0.97]">
            <Check className="size-4" aria-hidden /> Confirmar
          </button>
          <button type="button" onClick={() => cancelCard(messageId, card)} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-line-strong px-4 text-lume-body text-fg-2 hover:text-fg">
            <X className="size-4" aria-hidden /> Cancelar
          </button>
        </div>
      ) : (
        <p role="status" className={`mt-2 flex items-center gap-1.5 text-lume-body ${card.status === 'error' ? 'text-[var(--lume-danger)]' : 'text-fg-2'}`}>
          {card.status === 'done' ? <Check className="size-4 text-[var(--lume-chart-income)]" aria-hidden /> : null}
          {card.status === 'done' ? card.result : card.status === 'cancelled' ? 'Cancelado.' : card.result}
          {card.status === 'done' && card.url ? (
            <Link to={card.url} className="ml-auto inline-flex items-center text-accent-2 hover:text-fg">
              Ver <ChevronRight className="size-4" aria-hidden />
            </Link>
          ) : null}
        </p>
      )}
    </div>
  )
}
