import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { loadPreferences, savePreferences, type Preferences } from './preferences-storage'
import type { ColorMode } from './themes'
import { PreferencesContext } from './use-preferences'

export type PreferencesValue = {
  preferences: Preferences
  /** Modo efetivo (resolve "system"). */
  mode: ColorMode
  update: (patch: Partial<Preferences>) => void
}


function useSystemMode(): ColorMode {
  const query = '(prefers-color-scheme: light)'
  const [mode, setMode] = useState<ColorMode>(() => (matchMedia(query).matches ? 'light' : 'dark'))
  useEffect(() => {
    const mql = matchMedia(query)
    const onChange = () => setMode(mql.matches ? 'light' : 'dark')
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])
  return mode
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(loadPreferences)
  const systemMode = useSystemMode()
  const mode = preferences.colorMode === 'system' ? systemMode : preferences.colorMode

  // O tema é aplicado no <html>; as variáveis CSS retematizam todos os componentes.
  useEffect(() => {
    const root = document.documentElement
    root.dataset.accent = preferences.accent
    root.dataset.mode = mode
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim()
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg || '#09090D')
  }, [preferences.accent, mode])

  const update = useCallback((patch: Partial<Preferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...patch }
      savePreferences(next)
      return next
    })
  }, [])

  const value = useMemo(() => ({ preferences, mode, update }), [preferences, mode, update])
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}
