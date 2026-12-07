import { CloudCheck, CloudOff, LogOut, RefreshCw, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'

import { LumeButton } from '@/components/visual/LumeButton'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { useCloudSync, type CloudSyncStatus } from '@/features/sync/use-cloud-sync'

import { DeleteAccount } from './delete-account'
import { useAuth } from './use-auth'

const statusText: Record<CloudSyncStatus, string> = {
  off: '',
  starting: 'Sincronizando…',
  syncing: 'Sincronizando…',
  synced: 'Tudo salvo na sua conta',
  offline: 'Sem internet: o que você fizer fica salvo aqui e sobe quando a conexão voltar',
  error: 'Não foi possível sincronizar agora',
}

/** "Sua conta" no Perfil: e-mail, estado da sincronização e sair. */
export function AccountCard() {
  const { enabled, session, signOut } = useAuth()
  const { status, syncNow } = useCloudSync()
  const navigate = useNavigate()
  const [leaving, setLeaving] = useState(false)

  if (!enabled)
    return (
      <LumeSurface radius="lg" className="flex items-start gap-3 p-4">
        <Smartphone className="mt-0.5 size-5 shrink-0 text-accent-2" strokeWidth={1.7} aria-hidden />
        <p className="text-lume-body text-fg-2">Seus dados estão salvos só neste aparelho. As contas ficam disponíveis quando o LUME estiver ligado ao servidor.</p>
      </LumeSurface>
    )
  if (!session)
    return (
      <LumeSurface radius="lg" className="space-y-3 p-4">
        <p className="text-lume-body text-fg-2">Entre para guardar seus dados com segurança e usar em outros aparelhos.</p>
        <LumeButton onClick={() => navigate('/entrar')}>Entrar</LumeButton>
      </LumeSurface>
    )

  const Icon = status === 'offline' || status === 'error' ? CloudOff : CloudCheck
  return (
    <LumeSurface radius="lg" className="space-y-4 p-4">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 size-5 shrink-0 text-accent-2" strokeWidth={1.7} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lume-card font-medium">{session.user.email}</p>
          <p className="text-lume-aux text-fg-2" role="status">{statusText[status]}</p>
        </div>
        {status === 'error' ? (
          <button type="button" onClick={syncNow} aria-label="Tentar sincronizar de novo" className="grid size-9 place-items-center rounded-full text-fg-2 hover:bg-surface-2">
            <RefreshCw className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>
      <LumeButton variant="secondary" disabled={leaving} onClick={() => { setLeaving(true); void signOut() }}>
        <LogOut className="size-4" aria-hidden /> Sair da conta
      </LumeButton>
      <DeleteAccount />
    </LumeSurface>
  )
}
