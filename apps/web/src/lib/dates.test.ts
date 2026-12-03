import { describe, expect, it } from 'vitest'

import { buildMonthGrid, formatDayLabel } from './dates'

describe('buildMonthGrid', () => {
  it('monta semanas completas de domingo a sábado', () => {
    const weeks = buildMonthGrid(new Date(2026, 11, 1)) // dezembro/2026 começa numa terça
    expect(weeks.every((w) => w.length === 7)).toBe(true)
    expect(weeks[0][0].date.getDay()).toBe(0)
    expect(weeks[0][0].date.getDate()).toBe(29) // 29/nov
    expect(weeks[0][2]).toMatchObject({ inMonth: true })
    expect(weeks[0][2].date.getDate()).toBe(1)
    const inMonth = weeks.flat().filter((d) => d.inMonth)
    expect(inMonth).toHaveLength(31)
  })

  it('não cria semana extra quando o mês termina no sábado', () => {
    const weeks = buildMonthGrid(new Date(2026, 9, 1)) // out/2026 termina num sábado
    expect(weeks.at(-1)!.at(-1)!.date.getDate()).toBe(31)
  })
})

describe('formatDayLabel', () => {
  const today = new Date(2026, 11, 3)
  it('usa Hoje/Amanhã/Ontem e o dia da semana', () => {
    expect(formatDayLabel(new Date(2026, 11, 3), today)).toBe('Hoje, 03 de Dez')
    expect(formatDayLabel(new Date(2026, 11, 4), today)).toBe('Amanhã, 04 de Dez')
    expect(formatDayLabel(new Date(2026, 11, 2), today)).toBe('Ontem, 02 de Dez')
    expect(formatDayLabel(new Date(2026, 11, 5), today)).toBe('Sábado, 05 de Dez')
  })
})
