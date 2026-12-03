import { useState } from 'react'

import { LumeLogo } from '@/components/visual/LumeLogo'
import { Card } from '@/components/ui/card'
import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { AccountCard } from '@/features/auth/account-card'
import { usePreferences } from '@/features/preferences/use-preferences'
import { AccentPicker, ColorModePicker } from '@/features/preferences/theme-picker'

/** Perfil: nome, "Nossos temas" e "Modo" (como na prancha). */
export function ProfilePage() {
  const { preferences, update } = usePreferences()
  const [name, setName] = useState(preferences.displayName)
  const initial = (preferences.displayName.trim()[0] ?? '?').toUpperCase()

  const saveName = () => {
    const trimmed = name.trim()
    if (trimmed) update({ displayName: trimmed })
    else setName(preferences.displayName) // o nome não pode ficar vazio
  }

  return (
    <div className="space-y-6 pt-5 lg:pt-2">
      <PageHeader title="Perfil" />

      <Card className="flex items-center gap-4">
        <span aria-hidden className="inline-flex size-14 items-center justify-center rounded-full lume-grad-button text-xl font-semibold text-white">
          {initial}
        </span>
        <label className="min-w-0 flex-1">
          <span className="block text-lume-aux font-medium uppercase tracking-[0.08em] text-fg-3">Nome</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            maxLength={40}
            className="w-full bg-transparent text-lume-section font-semibold text-fg focus:outline-none"
          />
        </label>
      </Card>

      <section className="space-y-3">
        <SectionTitle>Sua conta</SectionTitle>
        <AccountCard />
      </section>

      <section className="space-y-3">
        <SectionTitle>Nossos temas</SectionTitle>
        <Card>
          <AccentPicker />
        </Card>
      </section>

      <section className="space-y-3">
        <SectionTitle>Modo</SectionTitle>
        <ColorModePicker />
      </section>

      <footer className="flex flex-col items-center gap-2 pt-4 text-lume-aux text-fg-3">
        <LumeLogo size="sm" layout="inline" />
        <p>Versão {__APP_VERSION__}</p>
      </footer>
    </div>
  )
}
