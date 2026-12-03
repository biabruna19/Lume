export const periodNames = ['Mensal', 'Anual', 'Personalizado'] as const
export type PeriodName = (typeof periodNames)[number]
