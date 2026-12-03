import { accentNames, type AccentName, type ColorModePreference } from './themes'

/**
 * Preferências do usuário.
 *
 * Etapa 1: guardadas apenas neste navegador (localStorage).
 * Etapa 2: passam a ser sincronizadas com a tabela `user_preferences` (Supabase),
 * mantendo o localStorage como cache para aplicar o tema antes da primeira pintura.
 */
export type Preferences = {
  accent: AccentName
  colorMode: ColorModePreference
  displayName: string
  onboardingCompleted: boolean
  /** Esconde valores no cartão de saldo (ícone de olho). */
  hideBalance: boolean
}

export const STORAGE_KEY = 'lume.preferences.v1'

export const defaultPreferences: Preferences = {
  accent: 'roxo',
  colorMode: 'dark',
  displayName: '',
  onboardingCompleted: false,
  hideBalance: false,
}

export function loadPreferences(storage: Storage = localStorage): Preferences {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    return raw ? sanitizePreferences(JSON.parse(raw)) : defaultPreferences
  } catch {
    return defaultPreferences
  }
}

export function savePreferences(prefs: Preferences, storage: Storage = localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Modo privado / cota cheia: segue funcionando em memória.
  }
}

/** Nunca confia no que veio do armazenamento: valores inválidos voltam ao padrão. */
export function sanitizePreferences(value: unknown): Preferences {
  const v = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  return {
    accent: accentNames.includes(v.accent as AccentName) ? (v.accent as AccentName) : defaultPreferences.accent,
    colorMode:
      v.colorMode === 'dark' || v.colorMode === 'light' || v.colorMode === 'system'
        ? v.colorMode
        : defaultPreferences.colorMode,
    displayName: typeof v.displayName === 'string' ? v.displayName.trim().slice(0, 40) : '',
    onboardingCompleted: v.onboardingCompleted === true,
    hideBalance: v.hideBalance === true,
  }
}
