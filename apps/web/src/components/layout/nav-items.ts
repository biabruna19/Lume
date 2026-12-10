import { CalendarDays, House, NotebookPen, Sparkles, Target, UserRound, Users, Wallet, type LucideIcon } from 'lucide-react'

export type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean }

/** Barra inferior: Início · Agenda · [+] · Planner · Perfil. Planner com caderno, para não confundir com a Agenda. */
export const bottomLeft: NavItem[] = [
  { to: '/', label: 'Início', icon: House, end: true },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
]
export const bottomRight: NavItem[] = [
  { to: '/planner', label: 'Organizar', icon: NotebookPen },
  { to: '/perfil', label: 'Perfil', icon: UserRound },
]
/** No computador há espaço: Finanças e Metas entram direto na lateral. */
export const sideItems: NavItem[] = [
  { to: '/', label: 'Início', icon: House, end: true },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/planner', label: 'Organizar', icon: NotebookPen },
  { to: '/financas', label: 'Finanças', icon: Wallet },
  { to: '/metas', label: 'Metas', icon: Target },
  { to: '/compartilhados', label: 'Compartilhados', icon: Users },
  { to: '/assistente', label: 'Assistente', icon: Sparkles },
  { to: '/perfil', label: 'Perfil', icon: UserRound },
]
