import { ChevronRight, Lightbulb, Sparkles } from 'lucide-react'
import { Link } from 'react-router'

import { EmptyState } from '@/components/ui/empty-state'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { useTransactions } from '@/features/finance/transactions-store'
import { useNotificationSettings } from '@/features/notifications/settings'

import { buildInsights } from './insights'

/** Dicas de economia calculadas dos seus lançamentos (sem IA) + atalho para o assistente. */
export function Suggestions({ today }: { today: Date }) {
  const txs = useTransactions()
  const limit = useNotificationSettings().spending.monthlyLimitCents
  const tips = buildInsights(txs, today, limit).slice(0, 3)
  return (
    <div className="space-y-2">
      {tips.length ? (
        tips.map((t) => (
          <LumeSurface key={t.key} radius="md" className="flex items-start gap-3 border-[color-mix(in_oklab,var(--accent-3)_22%,transparent)] bg-[color-mix(in_oklab,var(--accent)_8%,var(--surface))] px-4 py-3">
            <Lightbulb className="mt-0.5 size-5 shrink-0 text-accent-4" strokeWidth={1.7} aria-hidden />
            <p className="text-lume-body">{t.text}</p>
          </LumeSurface>
        ))
      ) : (
        <EmptyState icon={Sparkles} title="Sem sugestões por enquanto" description="Registre alguns lançamentos para receber dicas sobre seus gastos." />
      )}
      <Link to="/assistente" className="flex min-h-11 items-center gap-2 rounded-[var(--lume-radius-md)] border border-line px-4 py-2.5 text-lume-body text-fg-2 transition hover:bg-surface-2 hover:text-fg">
        <Sparkles className="size-4 text-accent-2" aria-hidden />
        <span className="flex-1">Pergunte ao assistente: “Quanto posso gastar neste fim de semana?”</span>
        <ChevronRight className="size-4 text-fg-3" aria-hidden />
      </Link>
    </div>
  )
}
