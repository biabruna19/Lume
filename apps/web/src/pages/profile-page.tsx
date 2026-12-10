import { Bell, Camera, ChevronDown, ChevronRight, Compass, Lock, Users } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'

import { LumeLogo } from '@/components/visual/LumeLogo'
import { Card } from '@/components/ui/card'
import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { AccountCard } from '@/features/auth/account-card'
import { useLockConfig } from '@/features/lock/lock-store'
import { tourStore } from '@/features/welcome/tour-store'
import { avatarFromFile } from '@/features/preferences/avatar'
import { usePreferences } from '@/features/preferences/use-preferences'
import { AccentPicker, ColorModePicker } from '@/features/preferences/theme-picker'
import { accentThemes } from '@/features/preferences/themes'

/** Perfil: nome, "Nossos temas" e "Modo" (como na prancha). */
export function ProfilePage() {
  const { preferences, update } = usePreferences()
  const [name, setName] = useState(preferences.displayName)
  const initial = (preferences.displayName.trim()[0] ?? '?').toUpperCase()
  const lock = useLockConfig()
  const [themesOpen, setThemesOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return
    setPhotoError(null)
    try {
      update({ avatar: await avatarFromFile(file) })
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : 'Não foi possível usar essa foto.')
    }
  }

  const saveName = () => {
    const trimmed = name.trim()
    if (trimmed) update({ displayName: trimmed })
    else setName(preferences.displayName) // o nome não pode ficar vazio
  }

  return (
    <div className="space-y-6 pt-5 lg:pt-2">
      <PageHeader title="Perfil" />

      <Card className="space-y-3">
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => fileRef.current?.click()} aria-label={preferences.avatar ? 'Trocar foto do perfil' : 'Adicionar foto do perfil'} className="relative shrink-0">
            {preferences.avatar ? (
              <img src={preferences.avatar} alt="" className="size-16 rounded-full object-cover" />
            ) : (
              <span aria-hidden className="inline-flex size-16 items-center justify-center rounded-full lume-grad-button text-2xl font-semibold text-white">{initial}</span>
            )}
            <span aria-hidden className="absolute -right-0.5 -bottom-0.5 grid size-6 place-items-center rounded-full border-2 border-[var(--lume-surface)] bg-accent text-white">
              <Camera className="size-3" />
            </span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void pickPhoto(e.target.files?.[0]); e.target.value = '' }} />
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
        </div>
        {photoError ? <p role="alert" className="text-lume-aux text-danger">{photoError}</p> : null}
        {preferences.avatar ? (
          <button type="button" onClick={() => update({ avatar: null })} className="text-lume-aux text-fg-3 hover:text-fg">Remover foto</button>
        ) : null}
      </Card>

      <section className="space-y-3">
        <SectionTitle>Sua conta</SectionTitle>
        <AccountCard />
      </section>

      <Link to="/perfil/bloqueio" className="block">
        <Card className="flex items-center gap-3 transition hover:border-line-strong">
          <Lock className="size-5 text-accent-2" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-lume-card font-medium">Bloqueio do app</span>
            <span className="block text-lume-body text-fg-2">{lock ? `Ligado${lock.credentialId ? ' · Face ID ou digital' : ' · PIN'}` : 'PIN, Face ID ou digital ao abrir'}</span>
          </span>
          <ChevronRight className="size-4 text-fg-3" aria-hidden />
        </Card>
      </Link>

      <Link to="/compartilhados" className="block">
        <Card className="flex items-center gap-3 transition hover:border-line-strong">
          <Users className="size-5 text-accent-2" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-lume-card font-medium">Compartilhados</span>
            <span className="block text-lume-body text-fg-2">Listas, metas e agenda com outra pessoa</span>
          </span>
          <ChevronRight className="size-4 text-fg-3" aria-hidden />
        </Card>
      </Link>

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

      <section className="space-y-3">
        <SectionTitle>Nossos temas</SectionTitle>
        <Card className="!p-0">
          <button type="button" onClick={() => setThemesOpen((v) => !v)} aria-expanded={themesOpen} aria-controls="temas"
            className="flex w-full items-center gap-3 px-4 py-3 text-left">
            <span aria-hidden className="size-9 shrink-0 rounded-full" style={{ backgroundImage: `linear-gradient(135deg, ${accentThemes[preferences.accent].swatch[0]}, ${accentThemes[preferences.accent].swatch[1]})` }} />
            <span className="min-w-0 flex-1">
              <span className="block text-lume-card font-medium">{accentThemes[preferences.accent].label}</span>
              <span className="block text-lume-aux text-fg-3">{themesOpen ? 'Escolha uma cor' : 'Toque para trocar'}</span>
            </span>
            <ChevronDown className={`size-4 text-fg-3 transition-transform ${themesOpen ? 'rotate-180' : ''}`} aria-hidden />
          </button>
          {themesOpen ? (
            <div id="temas" className="border-t border-line px-3 pb-4 pt-4">
              <AccentPicker compact />
            </div>
          ) : null}
        </Card>
      </section>

      <section className="space-y-3">
        <SectionTitle>Modo</SectionTitle>
        <ColorModePicker />
        <p className="pt-1 text-[0.7rem] text-fg-3">Versão {__APP_VERSION__} · Desenvolvido por Beatriz Oliveira</p>
      </section>

      <footer className="flex justify-center pt-8">
        <LumeLogo size="sm" layout="inline" />
      </footer>
    </div>
  )
}
