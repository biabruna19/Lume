import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { OpenFinanceSection } from './open-finance-section'

describe('OpenFinanceSection', () => {
  it('desligada: avisa que a conexão com o banco chega depois', () => {
    render(<OpenFinanceSection api={null} hasAccount={false} enabled={false} />)
    expect(screen.getByText(/chegam em uma próxima versão do LUME/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Conectar banco/ })).toBeNull()
  })

  it('ligada e sem conta: pede para entrar', () => {
    render(<OpenFinanceSection api={null} hasAccount={false} enabled />)
    expect(screen.getByText('Conecte seus bancos com uma conta')).toBeInTheDocument()
  })
})
