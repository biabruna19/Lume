import { Flag } from 'lucide-react'

import { listColorValue, priorityColor, priorityLabel } from './task-style'
import type { ListColor, Priority } from './tasks-store'

/** Bandeira de prioridade: cor + texto acessível (nunca só a cor). */
export function PriorityFlag({ priority, className = 'size-3.5' }: { priority: Priority; className?: string }) {
  if (!priority) return null
  return (
    <span className="inline-flex items-center" title={`Prioridade ${priorityLabel[priority].toLowerCase()}`}>
      <Flag className={className} style={{ color: priorityColor[priority] }} fill={priority === 3 ? 'currentColor' : 'none'} aria-hidden />
      <span className="sr-only">Prioridade {priorityLabel[priority].toLowerCase()}</span>
    </span>
  )
}

export function ListDot({ color, className = 'size-2' }: { color: ListColor; className?: string }) {
  return <span aria-hidden className={`inline-block shrink-0 rounded-full ${className}`} style={{ background: listColorValue[color] }} />
}
