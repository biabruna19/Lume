import { lazy, Suspense, useState } from 'react'

import { useGoalEditorTarget } from './goal-editor-store'

const Host = lazy(() => import('./goal-editor').then((m) => ({ default: m.GoalEditorHost })))

/** Os formulários de meta e projeto só são baixados na primeira vez que são abertos. */
export function LazyGoalEditor() {
  const target = useGoalEditorTarget()
  const [used, setUsed] = useState(false)
  if (target && !used) setUsed(true)
  return used ? (
    <Suspense fallback={null}>
      <Host />
    </Suspense>
  ) : null
}
