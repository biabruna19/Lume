import { useSyncExternalStore } from 'react'

import type { TaskInput } from './tasks-store'

/** Qual tarefa está aberta no editor (um editor para o app inteiro). */
export type TaskEditorTarget = { id: string } | { draft: Partial<TaskInput> } | null

let target: TaskEditorTarget = null
const listeners = new Set<() => void>()
const set = (t: TaskEditorTarget) => {
  target = t
  listeners.forEach((l) => l())
}

export const openTaskEditor = (id: string) => set({ id })
export const openNewTask = (draft: Partial<TaskInput> = {}) => set({ draft })
export const closeTaskEditor = () => set(null)
export const useTaskEditorTarget = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => target,
    () => target,
  )
