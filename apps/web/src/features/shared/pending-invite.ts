/** Convite aberto antes de entrar na conta: guardado para abrir depois do login. */
const PENDING = 'lume.invite.pending'
export const pendingInvite = {
  save(path: string) {
    try {
      localStorage.setItem(PENDING, path)
    } catch {
      // sem armazenamento: a pessoa abre o link de novo
    }
  },
  take(): string | null {
    try {
      const v = localStorage.getItem(PENDING)
      localStorage.removeItem(PENDING)
      return v && /^\/convite\/[a-f0-9]{32}$/.test(v) ? v : null
    } catch {
      return null
    }
  },
}
