import { describe, expect, it } from 'vitest'

import { authErrorMessage } from './auth-errors'

describe('mensagens de erro do login', () => {
  it('traduz os casos conhecidos', () => {
    expect(authErrorMessage({ code: 'email_address_invalid', status: 400 })).toMatch(/não é aceito/)
    expect(authErrorMessage({ code: 'unexpected_failure', status: 500, message: 'Error sending confirmation email' })).toMatch(/enviar o e-mail/)
    expect(authErrorMessage({ code: 'unexpected_failure', status: 500, message: 'Database error saving new user' })).toMatch(/criar sua conta/)
  })
  it('erro desconhecido mostra só o código, para investigar', () => {
    expect(authErrorMessage({ code: 'algo_novo', status: 422, message: 'detalhe interno' })).toBe('Não foi possível concluir agora. Tente de novo. (algo_novo)')
    expect(authErrorMessage({ status: 503 })).toBe('Não foi possível concluir agora. Tente de novo. (erro 503)')
    expect(authErrorMessage(null)).toBe('Não foi possível concluir agora. Tente de novo.')
  })
})
