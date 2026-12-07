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
    case 'email_provider_disabled':
      return 'Cadastro desativado no momento.'
    case 'email_address_invalid':
      return 'Este e-mail não é aceito. Confira se está certo ou use outro.'
    case 'email_address_not_authorized':
      return 'O envio de e-mails ainda está restrito. Use o e-mail de quem administra o LUME ou configure o envio de e-mails no Supabase.'
  }
  const message = error?.message ?? ''
  if (error?.status === 0 || /fetch|network/i.test(message)) return 'Sem conexão. Verifique a internet e tente de novo.'
  if (/sending.*(confirmation|recovery|magic|email)|smtp/i.test(message)) return 'Não conseguimos enviar o e-mail agora. Tente de novo em alguns minutos.'
  if (/database error/i.test(message)) return 'O servidor não conseguiu criar sua conta agora. Tente de novo em instantes.'
  // mostra o código (nunca dados da pessoa) para quem for investigar
  const detail = error?.code ?? (error?.status ? `erro ${error.status}` : '')
  return `Não foi possível concluir agora. Tente de novo.${detail ? ` (${detail})` : ''}`
}
