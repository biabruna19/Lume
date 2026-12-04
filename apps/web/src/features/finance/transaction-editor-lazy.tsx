import { lazy, Suspense, useState } from 'react'

import { useOpenTransactionId } from './transaction-editor-store'

const Host = lazy(() => import('./transaction-editor').then((m) => ({ default: m.TransactionEditorHost })))

/** O formulário de edição de lançamento só é baixado na primeira vez que é aberto. */
export function LazyTransactionEditor() {
  const id = useOpenTransactionId()
  const [used, setUsed] = useState(false)
  if (id && !used) setUsed(true)
  return used ? <Suspense fallback={null}><Host /></Suspense> : null
}
