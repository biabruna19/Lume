import { CalendarDays, CalendarRange, House, Sparkles, Target, UserRound, Wallet, type LucideIcon } from 'lucide-react'

export type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean }

/** Barra inferior da prancha: Início · Planner · [+] · Agenda · Perfil. */
export const bottomLeft: NavItem[] = [
  { to: '/', label: 'Início', icon: House, end: true },
  { to: '/planner', label: 'Planner', icon: CalendarRange },
]
export const bottomRight: NavItem[] = [
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/perfil', label: 'Perfil', icon: UserRound },
]
/** No computador há espaço: Finanças e Metas entram direto na lateral. */
export const sideItems: NavItem[] = [
  { to: '/', label: 'Início', icon: House, end: true },
  { to: '/planner', label: 'Planner', icon: CalendarRange },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/financas', label: 'Finanças', icon: Wallet },
  { to: '/metas', label: 'Metas', icon: Target },
  { to: '/assistente', label: 'Assistente', icon: Sparkles },
  { to: '/perfil', label: 'Perfil', icon: UserRound },
]
