import { CATEGORY_RULES, merchantKey, MERCHANTS, type EntryType } from '@/features/finance/parse-entry'
/**
 * Descrição e categoria de uma movimentação importada do banco ("PAG*IFOOD SAO PAULO"):
 * usa os mesmos estabelecimentos conhecidos, regras e o que a pessoa já ensinou.
 */
export function describeImported(raw: string, type: EntryType, learnedRules: Record<string, string> = {}): { description: string; category: string } {
  const clean = raw.replace(/\s+/g, ' ').trim()
  const merchant = MERCHANTS.find(([re]) => re.test(clean))
  const description = (merchant ? merchant[1] : titleCase(clean) || (type === 'income' ? 'Entrada' : 'Despesa')).slice(0, 120)
  const learned = learnedRules[merchantKey(description)] ?? learnedRules[merchantKey(clean)]
  const rule = type === 'expense' ? CATEGORY_RULES.find(([, re]) => re.test(clean)) : undefined
  return { description, category: learned ?? (rule ? rule[0] : type === 'income' ? (/sal[aá]rio|folha|pagto sal/i.test(clean) ? 'Salário' : 'Receitas') : 'Outros') }
}

/** "PADARIA SAO JOAO" → "Padaria Sao Joao" (extratos costumam vir em maiúsculas). */
function titleCase(s: string): string {
  if (s !== s.toUpperCase()) return s
  return s.toLowerCase().replace(/(^|[\s*/-])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase())
}
