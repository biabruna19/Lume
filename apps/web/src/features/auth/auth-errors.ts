/** Mensagens do Supabase Auth em português, sem expor detalhes técnicos. */
export function authErrorMessage(error: { code?: string; message?: string; status?: number } | null | undefined): string {
  switch (error?.code) {
    case 'invalid_credentials':
      return 'E-mail ou senha incorretos.'
    case 'email_not_confirmed':
      return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
    case 'user_already_exists':
    case 'email_exists':
      return 'Já existe uma conta com este e-mail. Tente entrar.'
    case 'weak_password':
      return 'Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Muitas tentativas. Aguarde um minuto e tente de novo.'
    case 'same_password':
      return 'A nova senha precisa ser diferente da atual.'
    case 'otp_expired':
      return 'O link expirou. Peça um novo.'
    case 'signup_disabled':
      return 'Cadastro desativado no momento.'
  }
  if (error?.status === 0 || /fetch|network/i.test(error?.message ?? '')) return 'Sem conexão. Verifique a internet e tente de novo.'
  return 'Não foi possível concluir agora. Tente de novo.'
}
