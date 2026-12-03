import { ChevronLeft } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { usePreferences } from '@/features/preferences/use-preferences'
import { AccentPicker, ColorModePicker } from '@/features/preferences/theme-picker'

/** Configuração inicial curta: nome + tema + modo. Tudo opcional exceto o nome. */
export function OnboardingPage() {
  const { preferences, update } = usePreferences()
  const navigate = useNavigate()
  const [name, setName] = useState(preferences.displayName)
  const trimmed = name.trim()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!trimmed) return
    update({ displayName: trimmed, onboardingCompleted: true })
    navigate('/', { replace: true })
  }

  return (
    <form onSubmit={submit} className="mx-auto min-h-dvh w-full max-w-xl space-y-7 px-5 pb-10 pt-safe">
      <button type="button" onClick={() => navigate(-1)} aria-label="Voltar"
        className="-ml-2 mt-3 inline-flex size-11 items-center justify-center rounded-full text-fg">
        <ChevronLeft className="size-6" aria-hidden />
      </button>
      <header>
        <h1 className="font-display text-[1.65rem] font-semibold">Vamos começar</h1>
        <p className="text-fg-2">Deixe o LUME com a sua cara.</p>
      </header>

      <label className="block space-y-3">
        <span className="font-display text-lg font-medium">Como podemos te chamar?</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Seu nome"
          autoComplete="given-name"
          maxLength={40}
          required
          className="block min-h-13 w-full rounded-2xl border border-line bg-surface px-4 text-base text-fg placeholder:text-fg-3 focus:border-accent-line focus:outline-none"
        />
      </label>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-medium">Nossos temas</h2>
        <Card>
          <AccentPicker />
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-medium">Modo</h2>
        <ColorModePicker />
      </section>

      <div className="space-y-2">
        <Button type="submit" disabled={!trimmed}>Continuar</Button>
        <p className="text-center text-sm text-fg-3">Você pode mudar tudo isso depois em Perfil.</p>
      </div>
    </form>
  )
}
