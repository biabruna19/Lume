import {
  ArrowLeftRight,
  BookOpen,
  CreditCard,
  Bus,
  CircleDollarSign,
  Clapperboard,
  Plane,
  ReceiptText,
  Repeat,
  HeartPulse,
  House,
  ShoppingBag,
  Sparkles,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

/**
 * Categorias de lançamento. As cores de gráfico vêm de variáveis CSS
 * (styles/theme.css) para não espalhar valores pelos componentes.
 */
export const categories: Record<string, { icon: LucideIcon; color: string }> = {
  Moradia: { icon: House, color: 'var(--lume-chart-1)' },
  Alimentação: { icon: Utensils, color: 'var(--lume-chart-2)' },
  Transporte: { icon: Bus, color: 'var(--lume-chart-3)' },
  Lazer: { icon: Clapperboard, color: 'var(--lume-chart-4)' },
  Saúde: { icon: HeartPulse, color: 'var(--lume-chart-6)' },
  Educação: { icon: BookOpen, color: 'var(--lume-chart-7)' },
  Compras: { icon: ShoppingBag, color: 'var(--lume-chart-8)' },
  Assinaturas: { icon: Repeat, color: 'var(--lume-chart-9)' },
  Viagens: { icon: Plane, color: 'var(--lume-chart-10)' },
  Contas: { icon: ReceiptText, color: 'var(--lume-chart-11)' },
  Salário: { icon: Wallet, color: 'var(--lume-chart-income)' },
  Receitas: { icon: CircleDollarSign, color: 'var(--lume-chart-income)' },
  Outros: { icon: Sparkles, color: 'var(--lume-chart-5)' },
  // movimentos (não são receita nem despesa)
  Transferência: { icon: ArrowLeftRight, color: 'var(--accent-mid)' },
  'Pagamento de fatura': { icon: CreditCard, color: 'var(--accent-mid)' },
}

export const expenseCategories = ['Alimentação', 'Transporte', 'Moradia', 'Contas', 'Saúde', 'Educação', 'Lazer', 'Compras', 'Assinaturas', 'Viagens', 'Outros']
export const incomeCategories = ['Salário', 'Receitas']

export function categoryInfo(name: string) {
  return categories[name] ?? categories.Outros
}
