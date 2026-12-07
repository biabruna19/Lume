import { describe, expect, it } from 'vitest'

import { supabaseBaseUrl } from './supabase-url'

describe('endereço do Supabase', () => {
  it('aceita o endereço como o painel mostra', () => {
    for (const raw of ['https://abc.supabase.co', 'https://abc.supabase.co/', ' https://abc.supabase.co/rest/v1/ ', 'https://abc.supabase.co/rest/v1', 'https://abc.supabase.co/auth/v1/'])
      expect(supabaseBaseUrl(raw)).toBe('https://abc.supabase.co')
  })
  it('vazio continua vazio', () => {
    expect(supabaseBaseUrl('')).toBeUndefined()
    expect(supabaseBaseUrl(undefined)).toBeUndefined()
  })
})
