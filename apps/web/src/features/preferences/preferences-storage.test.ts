import { describe, expect, it } from 'vitest'

import { defaultPreferences, loadPreferences, sanitizePreferences, savePreferences, STORAGE_KEY } from './preferences-storage'

describe('preferências', () => {
  it('usa os padrões quando não há nada salvo ou o JSON é inválido', () => {
    expect(loadPreferences()).toEqual(defaultPreferences)
    localStorage.setItem(STORAGE_KEY, '{quebrado')
    expect(loadPreferences()).toEqual(defaultPreferences)
  })

  it('descarta valores inválidos vindos do armazenamento', () => {
    expect(
      sanitizePreferences({ accent: 'neon', colorMode: 'sepia', displayName: 42, onboardingCompleted: 'sim' }),
    ).toEqual(defaultPreferences)
  })

  it('limita e apara o nome', () => {
    expect(sanitizePreferences({ displayName: `  ${'a'.repeat(60)}  ` }).displayName).toHaveLength(40)
  })

  it('salva e recarrega', () => {
    const prefs = { accent: 'verde', colorMode: 'light', displayName: 'Bia', onboardingCompleted: true, hideBalance: true, avatar: null } as const
    savePreferences(prefs)
    expect(loadPreferences()).toEqual(prefs)
  })
})
