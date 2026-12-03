import { ReceiptText } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { formatCents } from '@/lib/money'

const periods = ['Mensal', 'Anual', 'Personalizado'] as const
type Period = (typeof periods)[number]
const periodLabel: Record<Period, string> = { Mensal: 'Gastos no mês', Anual: 'Gastos no ano', Personalizado: 'Gastos no período' }

/**
 * Finanças (prancha): período, gráfico de rosca e últimas transações.
 * Sem lançamentos (Etapa 4) o total é R$ 0,00 e a rosca fica vazia;
 * o gráfico por categoria e o período personalizado completo chegam na Etapa 5.
 */
export function FinancesPage() {
  const [period, setPeriod] = useState<Period>('Mensal')
  const totalCents = 0

  return (
    <div className="space-y-6">
      <PageHeader title="Finanças" />

      <div role="tablist" aria-label="Período" className="grid grid-cols-3 gap-1 rounded-full bg-surface p-1">
        {periods.map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={period === p}
            onClick={() => setPeriod(p)}
            className={`min-h-10 rounded-full text-sm font-medium transition ${period === p ? 'bg-accent-2 text-bg' : 'text-fg-2 hover:text-fg'}`}>
            {p}
          </button>
        ))}
      </div>

      <section aria-label={periodLabel[period]} className="flex flex-col items-center gap-3 py-2">
        <div className="relative grid size-52 place-items-center">
          <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="50" cy="50" r="42" fill="none" stroke="var(--surface-2)" strokeWidth="9" />
          </svg>
          <div className="text-center">
            <p className="font-display text-2xl font-semibold">{formatCents(totalCents)}</p>
            <p className="text-sm text-fg-2">{periodLabel[period]}</p>
          </div>
        </div>
        <p className="text-center text-sm text-fg-3">As categorias aparecem quando houver lançamentos no período.</p>
      </section>

      <section className="space-y-3">
        <SectionTitle>Últimas transações</SectionTitle>
        <EmptyState
          icon={ReceiptText}
          title="Nenhuma transação"
          description='Registre em segundos escrevendo, por exemplo, "Mc Donalds - 80 reais".'
          stage="Etapa 4"
        />
      </section>
    </div>
  )
}
