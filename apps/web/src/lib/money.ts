/**
 * Valores monetários são sempre inteiros em centavos (regra da especificação:
 * nunca float em cálculos financeiros). Aqui só formatamos para exibição.
 */
export function formatCents(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new TypeError('Valor em centavos deve ser inteiro')
  const negative = cents < 0
  const abs = Math.abs(cents)
  const reais = Math.trunc(abs / 100)
  const rest = abs % 100
  const int = reais.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${negative ? '-' : ''}R$ ${int},${rest.toString().padStart(2, '0')}`
}
