import { Landmark, Link2Off, Plus, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Sheet } from '@/components/ui/sheet'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { usePaymentMethods } from '@/features/finance/accounts-store'
import { formatCents } from '@/lib/money'

import { BANK_LATER } from './bank-flag'
import { BankError, bankErrorText, type BankAccount, type BankApi, type BankConnection } from './bank-api'
import { fromSnapshot } from './import-store'
import { openPluggyConnect } from './pluggy-connect'
import { ReviewList } from './review-list'
import { useBank } from './use-bank'

const statusText: Record<BankConnection['status'], string> = {
  active: 'Conectado',
  updating: 'Atualizando no banco…',
  needs_action: 'Precisa reconectar',
  error: 'Com erro',
}
const kindText = { checking: 'Conta corrente', savings: 'Poupança', credit_card: 'Cartão de crédito' } as const

function ago(iso: string | null, now = Date.now()) {
  if (!iso) return 'ainda não atualizado'
  const min = Math.round((now - Date.parse(iso)) / 60_000)
  if (min < 2) return 'atualizado agora'
  if (min < 60) return `atualizado há ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `atualizado há ${h} h`
  return `atualizado em ${new Date(iso).toLocaleDateString('pt-BR')}`
}

/**
 * Open Finance (Pluggy): conectar banco com consentimento, ver contas e saldos, vincular
 * cada conta a uma conta/cartão do LUME, atualizar, revogar e revisar as movimentações.
 * Somente leitura: o LUME não movimenta dinheiro.
 */
export function OpenFinanceSection({ api, hasAccount, enabled }: { api: BankApi | null; hasAccount: boolean; enabled: boolean }) {
  const bank = useBank(enabled ? api : null)
  const [consentOpen, setConsentOpen] = useState(false)
  const [revoking, setRevoking] = useState<BankConnection | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const items = useMemo(() => (bank.snapshot ? fromSnapshot(bank.snapshot) : []), [bank.snapshot])

  if (!enabled) {
    return <EmptyState icon={Landmark} title="Em breve" description={BANK_LATER} />
  }
  if (!hasAccount || !api) {
    return <EmptyState icon={Landmark} title="Conecte seus bancos com uma conta" description="Para buscar saldos e movimentações direto do banco, entre na sua conta (em Perfil). O extrato em arquivo (OFX) funciona sem conta." />
  }
  if (bank.configured === null) return <p className="text-lume-body text-fg-3">Verificando…</p>
  if (!bank.configured) {
    return <EmptyState icon={Landmark} title="Conexão com bancos ainda não ligada" description="O servidor do LUME ainda não tem as credenciais do provedor de Open Finance. Enquanto isso, importe o extrato em arquivo (OFX)." />
  }

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label)
    bank.setError(null)
    try {
      await fn()
    } catch (e) {
      bank.setError(e instanceof BankError ? e.code : 'upstream')
    } finally {
      setBusy(null)
    }
  }

  const connect = (connectionId?: string) =>
    run(connectionId ? `reconnect:${connectionId}` : 'connect', async () => {
      const start = await api.connectToken(connectionId)
      const res = await openPluggyConnect(start)
      if (!res) return
      await api.register(res.itemId)
      await bank.load()
    })

  const connections = bank.snapshot?.connections ?? []

  return (
    <div className="space-y-4">
      {bank.error ? <p role="alert" className="text-lume-body text-[var(--lume-danger)]">{bankErrorText(bank.error)}</p> : null}

      {connections.map((c) => (
        <ConnectionCard key={c.id} c={c} accounts={(bank.snapshot?.accounts ?? []).filter((a) => a.connectionId === c.id)} api={api} onLinked={bank.load}
          busy={busy} syncing={bank.syncing}
          onRefresh={() => run(`refresh:${c.id}`, async () => {
            await api.refresh(c.id)
            await bank.sync()
          })}
          onReconnect={() => void connect(c.id)}
          onRevoke={() => setRevoking(c)} />
      ))}

      <button type="button" onClick={() => setConsentOpen(true)} disabled={busy === 'connect'}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface text-lume-body font-medium transition hover:border-accent disabled:opacity-60">
        <Plus className="size-4 text-accent-2" aria-hidden /> {busy === 'connect' ? 'Conectando…' : connections.length ? 'Conectar outro banco' : 'Conectar banco'}
      </button>

      {connections.length ? (
        <section className="space-y-3" aria-label="Movimentações do banco para revisar">
          <h3 className="text-lume-card font-semibold">Movimentações do banco</h3>
          <ReviewList items={items} emptyText={bank.syncing ? 'Buscando movimentações…' : 'Nenhuma movimentação nos últimos 120 dias.'} />
        </section>
      ) : null}

      <Sheet open={consentOpen} onClose={() => setConsentOpen(false)} title="Conectar banco">
        <div className="space-y-4 text-lume-body text-fg-2">
          <p className="flex gap-2"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-accent-2" aria-hidden /> Você vai autorizar o compartilhamento na tela da Pluggy, parceira de Open Finance. <b className="font-semibold text-fg">A senha do banco não passa pelo LUME</b> e não fica guardada aqui.</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>O LUME lê <b className="font-semibold text-fg">contas, cartões, saldos e movimentações</b>.</li>
            <li><b className="font-semibold text-fg">Somente leitura</b>: nada é pago nem transferido.</li>
            <li>Nada vira lançamento sem você revisar.</li>
            <li>Você pode <b className="font-semibold text-fg">revogar</b> a qualquer momento aqui mesmo.</li>
          </ul>
          <Button onClick={() => { setConsentOpen(false); void connect() }}>Autorizar e escolher o banco</Button>
        </div>
      </Sheet>

      <Sheet open={!!revoking} onClose={() => setRevoking(null)} title="Revogar acesso">
        <div className="space-y-4 text-lume-body text-fg-2">
          <p>O LUME para de ler <b className="font-semibold text-fg">{revoking?.institution}</b> e apaga as contas e movimentações vindas desse banco. Os lançamentos que você já importou ou conciliou continuam nas suas finanças.</p>
          <Button disabled={busy?.startsWith('revoke')} onClick={() => {
            const c = revoking
            if (!c) return
            void run(`revoke:${c.id}`, async () => {
              await api.revoke(c.id)
              setRevoking(null)
              await bank.load()
            })
          }}>{busy?.startsWith('revoke') ? 'Revogando…' : 'Revogar acesso'}</Button>
          <Button variant="ghost" onClick={() => setRevoking(null)}>Cancelar</Button>
        </div>
      </Sheet>
    </div>
  )
}

function ConnectionCard({ c, accounts, api, onLinked, busy, syncing, onRefresh, onReconnect, onRevoke }: {
  c: BankConnection; accounts: BankAccount[]; api: BankApi; onLinked: () => Promise<unknown>; busy: string | null; syncing: boolean
  onRefresh: () => void; onReconnect: () => void; onRevoke: () => void
}) {
  const methods = usePaymentMethods()
  const attention = c.status === 'needs_action' || c.status === 'error'
  return (
    <LumeSurface radius="lg" className="space-y-4 p-4">
      <div className="flex items-center gap-3">
        {c.institutionLogo ? (
          <img src={c.institutionLogo} alt="" className="size-10 shrink-0 rounded-full bg-white object-contain p-1" />
        ) : (
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-2"><Landmark className="size-5" aria-hidden /></span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-lume-card font-semibold">{c.institution}</p>
          <p className={`flex items-center gap-1 text-lume-aux ${attention ? 'text-[var(--lume-danger)]' : 'text-fg-3'}`}>
            {attention ? <TriangleAlert className="size-3.5" aria-hidden /> : null}
            {statusText[c.status]} · {syncing ? 'buscando…' : ago(c.lastSyncedAt)}
          </p>
        </div>
      </div>

      {accounts.length ? (
        <ul className="space-y-3">
          {accounts.map((a) => {
            const options = methods.filter((m) => (a.kind === 'credit_card' ? m.kind === 'card' : m.kind === 'account'))
            return (
              <li key={a.id} className="space-y-2 border-t border-line pt-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 truncate text-lume-body">{a.name}{a.numberHint ? <span className="text-fg-3"> ••{a.numberHint}</span> : null}</p>
                  <p className="shrink-0 text-lume-body font-semibold tabular-nums">{formatCents(a.balanceCents)}</p>
                </div>
                <p className="text-lume-aux text-fg-3">
                  {kindText[a.kind]}
                  {a.kind === 'credit_card' ? ' · fatura atual' : ' · saldo no banco'}
                  {a.availableLimitCents !== null ? ` · limite disponível ${formatCents(a.availableLimitCents)}` : ''}
                  {a.dueOn ? ` · vence ${a.dueOn.slice(8)}/${a.dueOn.slice(5, 7)}` : ''}
                </p>
                <label className="flex items-center gap-2 text-lume-aux text-fg-2">
                  <span className="shrink-0">No LUME é</span>
                  <select value={a.linkedMethodId ?? ''} aria-label={`Conta do LUME para ${a.name}`}
                    onChange={(e) => void api.link(a.id, e.target.value || null).then(onLinked)}
                    className="min-h-9 min-w-0 flex-1 rounded-full border border-line bg-surface px-3 text-lume-aux text-fg [color-scheme:dark] in-data-[mode=light]:[color-scheme:light]">
                    <option value="">não vincular</option>
                    {options.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </label>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-lume-body text-fg-3">{c.status === 'updating' ? 'O banco ainda está enviando os dados. Toque em Atualizar daqui a pouco.' : 'Nenhuma conta compartilhada por este banco.'}</p>
      )}

      <div className="flex flex-wrap gap-2">
        {attention ? (
          <button type="button" onClick={onReconnect} disabled={!!busy} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-lume-body font-medium text-on-accent disabled:opacity-60">
            <RefreshCw className="size-4" aria-hidden /> Reconectar
          </button>
        ) : (
          <button type="button" onClick={onRefresh} disabled={!!busy || syncing} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-4 text-lume-body text-fg-2 hover:text-fg disabled:opacity-60">
            <RefreshCw className={`size-4 ${busy === `refresh:${c.id}` || syncing ? 'animate-spin' : ''}`} aria-hidden /> Atualizar
          </button>
        )}
        <button type="button" onClick={onRevoke} disabled={!!busy} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-4 text-lume-body text-fg-2 hover:text-fg disabled:opacity-60">
          <Link2Off className="size-4" aria-hidden /> Revogar acesso
        </button>
      </div>
      <p className="text-lume-aux text-fg-3">Autorizado em {new Date(c.consentAt).toLocaleDateString('pt-BR')}.</p>
    </LumeSurface>
  )
}
