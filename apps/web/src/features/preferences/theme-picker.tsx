import { Check, Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'

import { usePreferences } from './use-preferences'
import { accentNames, accentThemes, type ColorModePreference } from './themes'

/** Grade "Nossos temas" (3 colunas), como na prancha. */
export function AccentPicker() {
  const { preferences, update } = usePreferences()
  return (
    <div role="radiogroup" aria-label="Tema de cor" className="grid grid-cols-3 gap-x-2 gap-y-4">
      {accentNames.map((name) => {
        const t = accentThemes[name]
        const selected = preferences.accent === name
        const darkCheck = name === 'pretoBranco' || name === 'amarelo' || name === 'grafiteDourado'
        return (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${t.label}, ${t.meaning}`}
            onClick={() => update({ accent: name })}
            className="flex flex-col items-center gap-1 rounded-2xl p-1 text-center">
            <span
              className={`flex size-16 items-center justify-center rounded-[var(--lume-radius-md)] ${
                selected ? 'ring-2 ring-accent-2 ring-offset-2 ring-offset-surface shadow-[var(--lume-shadow-glow)]' : ''
              }`}
              style={{ backgroundImage: `linear-gradient(135deg, ${t.swatch[0]}, ${t.swatch[1]})` }}>
              {selected ? <Check className={`size-6 ${darkCheck ? 'text-[#17151F]' : 'text-white'}`} strokeWidth={2.6} /> : null}
            </span>
            <span className="text-lume-body font-medium leading-tight">{t.label}</span>
            <span className="text-lume-aux leading-tight text-fg-2">({t.meaning})</span>
          </button>
        )
      })}
    </div>
  )
}

const modes: { value: ColorModePreference; label: string; icon: LucideIcon }[] = [
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'system', label: 'Sistema', icon: Monitor },
]

/** "Modo: Escuro / Claro" da prancha, com a opção de seguir o sistema. */
export function ColorModePicker() {
  const { preferences, update } = usePreferences()
  return (
    <div role="radiogroup" aria-label="Modo de cor" className="flex gap-1 rounded-full border border-line bg-surface p-1">
      {modes.map(({ value, label, icon: Icon }) => {
        const selected = preferences.colorMode === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => update({ colorMode: value })}
            className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border text-lume-body font-medium transition ${
              selected ? 'border-transparent bg-accent text-on-accent shadow-[var(--lume-shadow-glow)]' : 'border-transparent text-fg-2'
            }`}>
            <Icon className={`size-[18px] ${''}`} strokeWidth={1.8} aria-hidden />
            {label}
          </button>
        )
      })}
    </div>
  )
}
