import { Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Field } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'
import { supabase } from '@/lib/supabase'

const errorText: Record<string, string> = {
  offline: 'Sem internet. Tente de novo quando estiver conectado.',
  unauthorized: 'Entre na sua conta de novo para continuar.',
}

/**
 * Excluir a conta: apaga a pessoa e todos os dados no servidor (Edge Function
 * `delete-account`), desconecta Google Agenda e bancos e limpa este aparelho.
 * Pede para digitar EXCLUIR, porque não tem volta.
 */
export function DeleteAccount() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <LumeButton variant="link" className="!text-[var(--lume-danger)]" onClick={() => setOpen(true)}>
        <Trash2 className="size-4" aria-hidden /> Excluir conta
      </LumeButton>
      <Sheet open={open} onClose={() => setOpen(false)} title="Excluir conta">
        {open ? <DeleteForm /> : null}
      </Sheet>
    </>
  )
}

function DeleteForm() {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ready = typed.trim().toUpperCase() === 'EXCLUIR'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!ready || busy || !supabase) return
    if (!navigator.onLine) return setError(errorText.offline)
    setBusy(true)
    setError(null)
    const { error: err } = await supabase.functions.invoke('delete-account', { body: { confirm: 'EXCLUIR' } })
    if (err) {
      let code = 'upstream'
      try {
        code = (await (err as { context?: Response }).context?.json())?.error ?? code
      } catch {
        // resposta sem corpo
      }
      setBusy(false)
      return setError(errorText[code] ?? 'Não foi possível excluir agora. Tente de novo em instantes.')
    }
    await supabase.auth.signOut({ scope: 'local' }).catch(() => null)
    const { clearLocalAccountData } = await import('../sync/local-data')
    clearLocalAccountData()
    window.location.replace('/bem-vindo')
  }

  return (
    <form onSubmit={submit} className="space-y-4 pb-2">
      <p className="text-lume-body text-fg-2">
        Isto apaga sua conta e <strong className="text-fg">todos os seus dados</strong> do LUME: lançamentos, contas, planner, agenda, metas e conversas. O Google Agenda e os bancos conectados são desligados. Não dá para desfazer.
      </p>
      <p className="text-lume-body text-fg-2">Se quiser guardar uma cópia, use antes “Exportar meus dados”.</p>
      <Field label="Para confirmar, digite EXCLUIR" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" />
      {error ? <p role="alert" className="text-lume-aux text-danger">{error}</p> : null}
      <LumeButton type="submit" className="w-full !bg-none !bg-[var(--lume-danger)]" disabled={!ready || busy}>
        {busy ? 'Excluindo…' : 'Excluir minha conta'}
      </LumeButton>
    </form>
  )
}
