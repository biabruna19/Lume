import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { LockGate } from './lock-gate'
import { checkPin, setPin } from './lock-crypto'
import { lockStore } from './lock-store'

describe('bloqueio do app', () => {
  beforeEach(() => {
    localStorage.clear()
    lockStore.reset()
  })

  it('guarda só o resumo do PIN e confere', async () => {
    await setPin('2580')
    const raw = localStorage.getItem('lume.lock.v1')!
    expect(raw).not.toContain('2580')
    expect(await checkPin('2580')).toBe(true)
    expect(await checkPin('2581')).toBe(false)
    await expect(setPin('12')).rejects.toThrow()
  })

  it('abre trancado e libera com o PIN certo', async () => {
    await setPin('1357')
    lockStore.reset()
    render(<LockGate><p>Saldo secreto</p></LockGate>)
    const dialog = await screen.findByRole('dialog', { name: 'App bloqueado' })
    expect(dialog).toBeInTheDocument()
    for (const d of '1350') await act(async () => { fireEvent.click(screen.getByRole('button', { name: d })) })
    expect(await screen.findByText('PIN errado')).toBeInTheDocument()
    for (const d of '1357') await act(async () => { fireEvent.click(screen.getByRole('button', { name: d })) })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 3000 })
    expect(screen.getByText('Saldo secreto')).toBeVisible()
  })

  it('sem bloqueio, o app abre direto', () => {
    render(<LockGate><p>Início</p></LockGate>)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
