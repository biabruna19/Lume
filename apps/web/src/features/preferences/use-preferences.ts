import { createContext, useContext } from 'react'

import type { PreferencesValue } from './preferences-context'

export const PreferencesContext = createContext<PreferencesValue | null>(null)

export function usePreferences() {
  const ctx = useContext(PreferencesContext)
  if (!ctx) throw new Error('usePreferences precisa de <PreferencesProvider>')
  return ctx
}
