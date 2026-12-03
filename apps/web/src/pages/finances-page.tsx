import { ChartPie, ReceiptText } from 'lucide-react'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'

/** Finanças (4ª tela da prancha). Lançamentos na Etapa 4, fechamento mensal na Etapa 5. */
export function FinancesPage() {
  return (
    <div className="space-y-4">
      <PageHeader title="Finanças" />
      <EmptyState
        icon={ChartPie}
        title="Gastos do mês"
        description="O gráfico por categoria aparece quando houver lançamentos no período."
        stage="Etapa 5"
      />
      <EmptyState
        icon={ReceiptText}
        title="Últimas transações"
        description='Registre em segundos escrevendo, por exemplo, "Mc Donalds - 80 reais".'
        stage="Etapa 4"
      />
    </div>
  )
}
