import { CalendarRange, ListChecks, Repeat } from 'lucide-react'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'

/** Planner: checklists de hoje/semana/mês e hábitos. Implementação na Etapa 6. */
export function PlannerPage() {
  return (
    <div className="space-y-4 pt-5 lg:pt-2">
      <PageHeader title="Planner" subtitle="Tarefas, checklists e hábitos." />
      <EmptyState icon={ListChecks} title="Tarefas de hoje" description="Seu checklist do dia, com prioridades e subtarefas." stage="Etapa 6" />
      <EmptyState icon={CalendarRange} title="Semana e mês" description="Visões semanal e mensal, com tarefas atrasadas e recorrentes." stage="Etapa 6" />
      <EmptyState icon={Repeat} title="Hábitos e rotinas" description="Frequência, histórico e sequências de consistência." stage="Etapa 6" />
    </div>
  )
}
