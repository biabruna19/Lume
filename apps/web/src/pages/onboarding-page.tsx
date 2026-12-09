import { ChevronLeft } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { usePreferences } from '@/features/preferences/use-preferences'
import { tourStore } from '@/features/welcome/tour-store'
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
    // primeira vez: o Início abre o guia de primeiros passos (dá para pular)
    tourStore.start()
    navigate('/', { replace: true })
  }

  return (
    <form onSubmit={submit} className="relative mx-auto min-h-dvh w-full max-w-xl space-y-7 px-5 pb-10 pt-safe">
      <button type="button" onClick={() => navigate(-1)} aria-label="Voltar"
        className="-ml-2 mt-3 inline-flex size-11 items-center justify-center rounded-full text-fg">
        <ChevronLeft className="size-6" aria-hidden />
      </button>
      <header>
        <h1 className="text-lume-title font-semibold tracking-[-0.01em]">Vamos começar</h1>
        <p className="mt-1 text-lume-body text-fg-2">Deixe o LUME com a sua cara.</p>
      </header>

      <label className="block space-y-3">
        <span className="text-lume-section font-semibold">Como podemos te chamar?</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Seu nome"
          autoComplete="given-name"
          maxLength={40}
          required
          className="block min-h-13 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 text-base text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none"
        />
      </label>

      <section className="space-y-3">
        <h2 className="text-lume-section font-semibold">Nossos temas</h2>
        <Card>
          <AccentPicker />
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-lume-section font-semibold">Modo</h2>
        <ColorModePicker />
      </section>

      <div className="space-y-2">
        <Button type="submit" disabled={!trimmed}>Continuar</Button>
        <p className="text-center text-lume-aux text-fg-3">Você pode mudar tudo isso depois em Perfil.</p>
      </div>
    </form>
  )
}
