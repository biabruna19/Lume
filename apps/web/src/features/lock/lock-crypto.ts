import { lockStore, PIN_RE } from './lock-store'

/** Contas do PIN e Face ID/digital: baixado só na tela de desbloqueio e no ajuste. */
const ITERATIONS = 150_000
const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf instanceof Uint8Array ? buf : new Uint8Array(buf))))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function derive(pin: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256)
  return b64(bits)
}

/** Comparação sem atalho (mesmo tempo para qualquer PIN errado). */
const same = (a: string, b: string) => a.length === b.length && [...a].reduce((d, c, i) => d | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0

export async function setPin(pin: string) {
  if (!PIN_RE.test(pin)) throw new TypeError('O PIN precisa ter de 4 a 6 números.')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  lockStore.saveHash({ salt: b64(salt), hash: await derive(pin, salt, ITERATIONS), iterations: ITERATIONS, length: pin.length })
}

export async function checkPin(pin: string) {
  const c = lockStore.get()
  if (!c || !PIN_RE.test(pin)) return false
  return same(await derive(pin, unb64(c.salt), c.iterations), c.hash)
}

// ── Face ID / digital (WebAuthn com o autenticador do próprio aparelho) ──
export async function biometricAvailable() {
  try {
    return typeof PublicKeyCredential !== 'undefined' && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
  } catch {
    return false
  }
}

/** Cria a chave no aparelho (o sistema pede Face ID/digital). Devolve o id. */
export async function registerBiometric(name: string): Promise<string> {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'LUME', id: location.hostname },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: name || 'LUME', displayName: name || 'LUME' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60_000,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null
  if (!cred) throw new Error('Não foi possível ativar.')
  return b64(cred.rawId)
}

/** Pede Face ID/digital. true = a pessoa confirmou. */
export async function verifyBiometric(credentialId: string): Promise<boolean> {
  try {
    const got = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rpId: location.hostname,
        allowCredentials: [{ type: 'public-key', id: unb64(credentialId) as BufferSource }],
        userVerification: 'required',
        timeout: 60_000,
      },
    })
    // confere que o aparelho realmente verificou a pessoa (bit UV dos dados do autenticador)
    const data = (got as PublicKeyCredential | null)?.response as AuthenticatorAssertionResponse | undefined
    return !!data && (new Uint8Array(data.authenticatorData)[32] & 0x04) !== 0
  } catch {
    return false
  }
}
