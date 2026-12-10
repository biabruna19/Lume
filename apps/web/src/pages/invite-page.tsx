import { Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { BackLink, PageHeader } from '@/components/ui/page-header'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { KIND_LABEL } from '@/features/shared/shared-api'
import { useRemote, useSharedApi } from '@/features/shared/use-shared'

/** Link de convite (/convite/:código): mostra o que é e quem convidou; "Participar" entra. */
export function InvitePage() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const { api } = useSharedApi()
  const valid = /^[a-f0-9]{32}$/.test(code)
  const preview = useRemote(api && valid ? code : null, () => api!.preview(code))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const p = preview.data

  const join = async () => {
    if (!api) return
    setBusy(true)
    try {
      const id = await api.join(code)
      if (id) navigate(`/compartilhados/${id}`, { replace: true })
      else setError('Este convite não vale mais.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível entrar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <BackLink to="/compartilhados" label="Compartilhados" />
      <PageHeader title="Convite" />
      <LumeSurface radius="lg" className="space-y-4 p-6 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-accent-soft text-accent-2"><Users className="size-7" aria-hidden /></span>
        {!valid || (preview.loaded && !p) ? (
          <p className="text-lume-body text-fg-2">Este convite não existe mais. Peça um novo link para quem te chamou.</p>
        ) : !p ? (
          <p className="text-lume-body text-fg-3" aria-busy="true">{preview.error ?? 'Carregando…'}</p>
        ) : (
          <>
            <div>
              <p className="text-lume-section font-semibold">{p.name}</p>
              <p className="text-lume-aux text-fg-3">{KIND_LABEL[p.kind]}{p.owner_name ? ` · convite de ${p.owner_name}` : ''}</p>
            </div>
            {p.already_member ? (
              <Link to={`/compartilhados/${p.space_id}`} className="block"><LumeButton className="w-full">Abrir</LumeButton></Link>
            ) : (
              <LumeButton className="w-full" disabled={busy} onClick={() => void join()}>Participar</LumeButton>
            )}
            <p className="text-lume-aux text-fg-3">Quem participa vê e altera os itens. Seus outros dados continuam só seus.</p>
          </>
        )}
        {error ? <p role="alert" className="text-lume-aux text-danger">{error}</p> : null}
      </LumeSurface>
    </div>
  )
}
