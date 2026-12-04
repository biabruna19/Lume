import { lazy, Suspense, useState } from 'react'

import { useEventTarget } from './event-editor-store'

const Host = lazy(() => import('./event-editor').then((m) => ({ default: m.EventEditorHost })))

/** O formulário de compromisso só é baixado na primeira vez que é aberto. */
export function LazyEventEditor() {
  const target = useEventTarget()
  const [used, setUsed] = useState(false)
  if (target && !used) setUsed(true)
  return used ? (
    <Suspense fallback={null}>
      <Host />
    </Suspense>
  ) : null
}
