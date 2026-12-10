import { FileUp, X } from 'lucide-react'
import { useId, useMemo, useRef, useState } from 'react'

import { LumeSurface } from '@/components/visual/LumeSurface'
import { usePaymentMethods, type PaymentMethod } from '@/features/finance/accounts-store'
import { formatCents } from '@/lib/money'

import { decodeOfx, OFX_MAX_BYTES, OfxError, parseOfx, type OfxAccount } from './ofx'
import type { ImportedTx } from './reconcile'
import { ReviewList } from './review-list'

const kindLabel = { checking: 'Conta corrente', savings: 'Poupança', credit_card: 'Cartão de crédito' } as const
const compatible = (kind: OfxAccount['kind'], m: PaymentMethod) => (kind === 'credit_card' ? m.kind === 'card' : m.kind === 'account')

/**
 * Importar extrato OFX: funciona sem provedor e sem conta. O arquivo é lido aqui no
 * aparelho; as movimentações passam pela mesma revisão do Open Finance.
 */
export function OfxImport() {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const methods = usePaymentMethods()
  const [file, setFile] = useState<{ name: string; accounts: OfxAccount[] } | null>(null)
  const [links, setLinks] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const read = async (f: File | undefined) => {
    setError(null)
    if (!f) return
    if (f.size > OFX_MAX_BYTES) return setError('Arquivo grande demais (máximo 5 MB). Exporte um período menor.')
    try {
      const accounts = parseOfx(decodeOfx(new Uint8Array(await f.arrayBuffer())))
      setFile({ name: f.name, accounts })
      // uma só conta/cartão compatível: já vem escolhida
      setLinks(accounts.map((a) => {
        const options = methods.filter((m) => compatible(a.kind, m))
        return options.length === 1 ? options[0].id : ''
      }))
    } catch (e) {
      setFile(null)
      setError(e instanceof OfxError ? e.message : 'Não consegui ler este arquivo. Confira se é um extrato OFX.')
    } finally {
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const items = useMemo<ImportedTx[]>(() => {
    if (!file) return []
    return file.accounts.flatMap((a, i) => {
      const method = methods.find((m) => m.id === links[i])
      const name = method?.name ?? `${kindLabel[a.kind]}${a.numberHint ? ` ••${a.numberHint}` : ''}`
      return a.transactions.map((t): ImportedTx => ({ ...t, source: 'ofx', pending: false, accountKind: a.kind, accountName: name, ...(method ? { methodId: method.id } : {}) }))
    })
  }, [file, links, methods])

  return (
    <div className="space-y-4">
      <label htmlFor={inputId}
        className="flex min-h-14 cursor-pointer items-center gap-3 rounded-[var(--lume-radius-md)] border border-dashed border-line-strong bg-surface px-4 py-3 transition hover:border-accent">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-2"><FileUp className="size-5" aria-hidden /></span>
        <span className="min-w-0">
          <span className="block text-lume-card font-medium">{file ? 'Escolher outro arquivo' : 'Escolher arquivo OFX'}</span>
          <span className="block text-lume-aux text-fg-3">No app ou site do banco: Extrato → Exportar → OFX. Fica só neste aparelho.</span>
        </span>
      </label>
      <input ref={inputRef} id={inputId} type="file" accept=".ofx,.OFX,application/x-ofx,application/ofx" className="sr-only" onChange={(e) => void read(e.target.files?.[0])} />
      {error ? <p role="alert" className="text-lume-body text-[var(--lume-danger)]">{error}</p> : null}

      {file ? (
        <div className="space-y-4">
          {file.accounts.map((a, i) => {
            const options = methods.filter((m) => compatible(a.kind, m))
            return (
              <LumeSurface key={i} radius="md" className="space-y-3 px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-lume-card font-medium">{kindLabel[a.kind]}{a.numberHint ? ` ••${a.numberHint}` : ''}</p>
                    <p className="text-lume-aux text-fg-3">{file.name} · {a.transactions.length} {a.transactions.length === 1 ? 'movimentação' : 'movimentações'}</p>
                  </div>
                  {i === 0 ? (
                    <button type="button" aria-label="Fechar arquivo" onClick={() => setFile(null)} className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-fg-2"><X className="size-4" aria-hidden /></button>
                  ) : null}
                </div>
                {a.balanceCents !== null ? (
                  <p className="text-lume-body text-fg-2">Saldo no banco{a.balanceOn ? ` em ${a.balanceOn.slice(8)}/${a.balanceOn.slice(5, 7)}` : ''}: <b className="font-semibold text-fg">{formatCents(a.balanceCents)}</b></p>
                ) : null}
                <label className="block space-y-2.5">
                  <span className="block text-lume-body font-medium">{a.kind === 'credit_card' ? 'Qual cartão do LUME é este?' : 'Qual conta do LUME é esta?'}</span>
                  <select value={links[i] ?? ''} onChange={(e) => setLinks((l) => l.map((v, j) => (j === i ? e.target.value : v)))}
                    className="block min-h-11 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface px-3 text-lume-body text-fg [color-scheme:dark] in-data-[mode=light]:[color-scheme:light]">
                    <option value="">Nenhuma (não informar)</option>
                    {options.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </label>
              </LumeSurface>
            )
          })}
          <ReviewList items={items} emptyText="Este arquivo não tem movimentações." />
        </div>
      ) : null}
    </div>
  )
}
