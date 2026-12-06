import { ChevronLeft } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'

import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { useAuth } from '@/features/auth/use-auth'
import { supabaseBankApi } from '@/features/banking/bank-api'
import { OfxImport } from '@/features/banking/ofx-import'
import { OpenFinanceSection } from '@/features/banking/open-finance-section'
import { supabase } from '@/lib/supabase'

/** Bancos e importação: Open Finance (com conta) e extrato OFX (sempre), com conciliação. */
export function BanksPage() {
  const { session } = useAuth()
  const hasAccount = !!(supabase && session)
  const api = useMemo(() => (hasAccount ? supabaseBankApi(supabase!) : null), [hasAccount])

  return (
    <div className="space-y-6">
      <Link to="/financas" className="-mb-3 inline-flex min-h-10 items-center gap-1 pt-3 text-lume-body text-fg-2 hover:text-fg lg:pt-0">
        <ChevronLeft className="size-4" aria-hidden /> Finanças
      </Link>
      <PageHeader title="Bancos e importação" subtitle="Traga as movimentações do banco sem digitar e confira com o que você lançou." />

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-10">
        <section className="min-w-0 space-y-3">
          <SectionTitle>Open Finance</SectionTitle>
          <OpenFinanceSection api={api} hasAccount={hasAccount} />
        </section>
        <section className="min-w-0 space-y-3">
          <SectionTitle>Extrato em arquivo (OFX)</SectionTitle>
          <OfxImport />
        </section>
      </div>
    </div>
  )
}
