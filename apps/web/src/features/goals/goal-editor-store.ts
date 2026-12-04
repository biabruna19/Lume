import { useSyncExternalStore } from 'react'

import type { GoalInput, ProjectInput } from './goals-store'

/** Qual meta ou projeto está aberto no editor (um para o app inteiro: Metas, Início e "+"). */
export type GoalEditorTarget =
  | { type: 'goal'; id: string }
  | { type: 'goal'; draft: Partial<GoalInput> }
  | { type: 'project'; id: string }
  | { type: 'project'; draft: Partial<ProjectInput> }
  | null

let target: GoalEditorTarget = null
const listeners = new Set<() => void>()
const set = (t: GoalEditorTarget) => {
  target = t
  listeners.forEach((l) => l())
}
export const openGoal = (id: string) => set({ type: 'goal', id })
export const openNewGoal = (draft: Partial<GoalInput> = {}) => set({ type: 'goal', draft })
export const openProject = (id: string) => set({ type: 'project', id })
export const openNewProject = (draft: Partial<ProjectInput> = {}) => set({ type: 'project', draft })
export const closeGoalEditor = () => set(null)
export const useGoalEditorTarget = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => target, () => target)
