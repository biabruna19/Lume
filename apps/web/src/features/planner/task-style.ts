import type { ListColor, Priority } from './tasks-store'

/** Cores das listas (as mesmas dos temas do LUME). */
export const listColorValue: Record<ListColor, string> = {
  violeta: '#8b5cf6',
  rosa: '#f2557a',
  azul: '#5b84ff',
  verde: '#34c472',
  amarelo: '#f2b230',
  laranja: '#f7864f',
}

export const priorityLabel: Record<Priority, string> = { 0: 'Sem prioridade', 1: 'Baixa', 2: 'Média', 3: 'Alta' }
export const priorityColor: Record<Priority, string> = { 0: 'var(--fg-3)', 1: 'var(--fg-2)', 2: 'var(--accent-mid)', 3: 'var(--lume-coral)' }

