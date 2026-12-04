import { ChevronDown } from 'lucide-react'
import { useState } from 'react'

import { SectionTitle } from '@/components/ui/page-header'
import type { Day } from '@/features/planner/days'
import { QuickTask } from '@/features/planner/quick-task'
import { openTaskEditor } from '@/features/planner/task-editor-store'
import { TaskItem } from '@/features/planner/task-row'
import { useTaskLists, useTasks } from '@/features/planner/tasks-store'

/**
 * Tarefas de uma meta ou de um projeto. São tarefas comuns do Planner (aparecem
 * em Meu Dia, na Agenda se tiverem horário, etc.), só que ligadas a este item.
 * Subtarefas são editadas na própria tarefa.
 */
export function LinkedTasks({ link, today, title = 'Tarefas' }: { link: { goalId: string } | { projectId: string }; today: Day; title?: string }) {
  const lists = useTaskLists()
  const all = useTasks()
  const [showDone, setShowDone] = useState(false)
  const mine = all.filter((t) => ('goalId' in link ? t.goalId === link.goalId : t.projectId === link.projectId))
  const open = mine.filter((t) => !t.completedAt)
  const done = mine.filter((t) => t.completedAt)
  return (
    <section className="space-y-3" aria-label={title}>
      <SectionTitle>{title}{mine.length ? <span className="ml-1.5 text-lume-body font-normal text-fg-3">{done.length}/{mine.length}</span> : null}</SectionTitle>
      <QuickTask label="Nova tarefa" extra={link} />
      {open.length ? (
        <ul className="space-y-2">
          {open.map((t) => <li key={t.id}><TaskItem task={t} lists={lists} today={today} showDate onOpen={openTaskEditor} /></li>)}
        </ul>
      ) : mine.length ? null : (
        <p className="text-lume-body text-fg-3">Nenhuma tarefa ainda. Escreva acima, por exemplo "Pesquisar preços sexta".</p>
      )}
      {done.length ? (
        <>
          <button type="button" onClick={() => setShowDone(!showDone)} aria-expanded={showDone} className="inline-flex min-h-10 items-center gap-1 text-lume-body font-medium text-fg-2 hover:text-fg">
            <ChevronDown className={`size-4 transition ${showDone ? 'rotate-180' : ''}`} aria-hidden /> Concluídas ({done.length})
          </button>
          {showDone ? (
            <ul className="space-y-2">
              {done.map((t) => <li key={t.id}><TaskItem task={t} lists={lists} today={today} showDate onOpen={openTaskEditor} /></li>)}
            </ul>
          ) : null}
        </>
      ) : null}
    </section>
  )
}
