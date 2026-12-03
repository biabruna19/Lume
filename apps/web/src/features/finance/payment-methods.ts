import { Banknote, Landmark, PiggyBank, Wallet, type LucideIcon } from 'lucide-react'

import { accountsStore, type AccountKind } from './accounts-store'
import { transactionsStore } from './transactions-store'

export const accountIcon: Record<AccountKind, LucideIcon> = {
  checking: Landmark,
  savings: PiggyBank,
  wallet: Wallet,
  cash: Banknote,
  investment: PiggyBank,
}
export const KINDS: AccountKind[] = ['checking', 'savings', 'wallet', 'cash']
export const namePlaceholder: Record<AccountKind, string> = {
  checking: 'Ex.: Nubank, Itaú, Caixa',
  savings: 'Ex.: Poupança Caixa',
  wallet: 'Ex.: Carteira',
  cash: 'Ex.: Dinheiro',
  investment: 'Ex.: Tesouro',
}

/** Exclui conta/cartão; os lançamentos continuam, só deixam de estar ligados a ele. */
export function removePaymentMethod(id: string) {
  transactionsStore.detachMethod(id)
  accountsStore.remove(id)
}
