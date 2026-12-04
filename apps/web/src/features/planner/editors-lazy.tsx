import { lazy, Suspense, useState } from 'react'

import { useNoteTarget } from './note-editor-store'
import { useTaskEditorTarget } from './task-editor-store'

const TaskHost = lazy(() => import('./task-editor').then((m) => ({ default: m.TaskEditorHost })))
const NoteHost = lazy(() => import('./note-editor').then((m) => ({ default: m.NoteEditorHost })))

/** Os formulários de tarefa e de nota só são baixados na primeira vez que são abertos. */
export function LazyTaskEditor() {
  const target = useTaskEditorTarget()
  const [used, setUsed] = useState(false)
  if (target && !used) setUsed(true)
  return used ? <Suspense fallback={null}><TaskHost /></Suspense> : null
}

export function LazyNoteEditor() {
  const target = useNoteTarget()
  const [used, setUsed] = useState(false)
  if (target && !used) setUsed(true)
  return used ? <Suspense fallback={null}><NoteHost /></Suspense> : null
}
