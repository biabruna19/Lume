import { Bell, ChevronRight, Compass, Download } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { LumeLogo } from '@/components/visual/LumeLogo'
import { Card } from '@/components/ui/card'
import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { AccountCard } from '@/features/auth/account-card'
import { downloadBackup } from '@/features/backup/export-data'
import { tourStore } from '@/features/welcome/tour-store'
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

      <Link to="/perfil/notificacoes" className="block">
        <Card className="flex items-center gap-3 transition hover:border-line-strong">
          <Bell className="size-5 text-accent-2" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-lume-card font-medium">Notificações</span>
            <span className="block text-lume-body text-fg-2">Avisos no celular, antecedência e frequência</span>
          </span>
          <ChevronRight className="size-4 text-fg-3" aria-hidden />
        </Card>
      </Link>

      <button type="button" onClick={() => tourStore.start()} className="block w-full text-left">
        <Card className="flex items-center gap-3 transition hover:border-line-strong">
          <Compass className="size-5 text-accent-2" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-lume-card font-medium">Guia do LUME</span>
            <span className="block text-lume-body text-fg-2">Rever os primeiros passos</span>
          </span>
        </Card>
      </button>

      <button type="button" onClick={() => downloadBackup()} className="block w-full text-left">
        <Card className="flex items-center gap-3 transition hover:border-line-strong">
          <Download className="size-5 text-accent-2" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-lume-card font-medium">Exportar meus dados</span>
            <span className="block text-lume-body text-fg-2">Cópia completa em arquivo (JSON)</span>
          </span>
        </Card>
      </button>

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
        <p>Versão {__APP_VERSION__} · Desenvolvido por Beatriz Oliveira</p>
      </footer>
    </div>
  )
}
