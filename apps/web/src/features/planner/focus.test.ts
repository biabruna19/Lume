import { describe, expect, it } from 'vitest'

import { formatClock, initialFocus, pause, remaining, reset, setLength, skip, start, tick } from './focus'

const t0 = new Date(2026, 11, 7, 9).getTime()
const min = 60_000

describe('modo foco (Pomodoro)', () => {
  it('conta pelo horário de término e pausa sem perder tempo', () => {
    let s = start(initialFocus(t0), t0)
    expect(remaining(s, t0 + 5 * min)).toBe(20 * min)
    s = pause(s, t0 + 5 * min)
    expect(remaining(s, t0 + 60 * min)).toBe(20 * min)
    s = start(s, t0 + 60 * min)
    expect(s.endsAt).toBe(t0 + 80 * min)
    expect(formatClock(remaining(s, t0 + 61 * min))).toBe('19:00')
  })

  it('foco concluído conta no dia e leva à pausa; o 4º leva à pausa longa', () => {
    let s = initialFocus(t0)
    let now = t0
    for (let i = 1; i <= 4; i++) {
      s = start(s, now)
      now += 25 * min
      const r = tick(s, now)
      expect(r.finished).toBe('focus')
      s = r.state
      expect(s.phase).toBe(i === 4 ? 'long' : 'short')
      expect(remaining(s)).toBe((i === 4 ? 15 : 5) * min)
      s = skip(s, now) // pula a pausa
      expect(s.phase).toBe('focus')
    }
    expect(s.today).toMatchObject({ sessions: 4, minutes: 100 })
    expect(s.cycle).toBe(0)
  })

  it('pular um foco não conta; bloco de 50 minutos tem pausas maiores', () => {
    let s = skip(start(initialFocus(t0), t0), t0 + min)
    expect(s.today.sessions).toBe(0)
    s = setLength(reset(skip(s, t0)), 50)
    expect(remaining(s)).toBe(50 * min)
    s = tick(start(s, t0), t0 + 50 * min).state
    expect(remaining(s)).toBe(10 * min)
  })

  it('o dia seguinte começa do zero', () => {
    let s = tick(start(initialFocus(t0), t0), t0 + 25 * min).state
    expect(s.today.sessions).toBe(1)
    s = tick(s, t0 + 24 * 60 * min).state
    expect(s.today.sessions).toBe(0)
  })
})
