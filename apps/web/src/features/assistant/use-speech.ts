import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Voz pelo próprio navegador (Web Speech): ditar a pergunta e ouvir a resposta.
 * Some quando o navegador não oferece. No Chrome, o reconhecimento de voz é feito
 * pelo serviço do navegador (o áudio sai do aparelho); a leitura em voz alta é local.
 */
type Recognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}
type RecognitionCtor = new () => Recognition

const ctor = (): RecognitionCtor | null => {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function useDictation(onText: (text: string, final: boolean) => void) {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const rec = useRef<Recognition | null>(null)
  const supported = !!ctor()
  const cb = useRef(onText)
  useEffect(() => {
    cb.current = onText
  }, [onText])
  useEffect(() => () => rec.current?.abort(), [])

  const start = useCallback(() => {
    const C = ctor()
    if (!C) return
    setError('')
    const r = new C()
    r.lang = 'pt-BR'
    r.interimResults = true
    r.continuous = false
    r.onresult = (e) => {
      const list = Array.from(e.results)
      cb.current(list.map((x) => x[0]?.transcript ?? '').join(''), list.every((x) => x.isFinal))
    }
    r.onerror = (e) => setError(e.error === 'not-allowed' ? 'Permita o uso do microfone para ditar.' : e.error === 'no-speech' ? 'Não ouvi nada. Tente de novo.' : 'Não deu para ouvir agora.')
    r.onend = () => setListening(false)
    rec.current = r
    r.start()
    setListening(true)
  }, [])
  const stop = useCallback(() => rec.current?.stop(), [])
  return { supported, listening, error, start, stop }
}

const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'

/** Lê um texto em voz alta (sem os asteriscos do negrito). */
export function speak(text: string) {
  if (!canSpeak()) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text.replace(/\*\*/g, '').replace(/^\s*[-•]\s+/gm, ''))
  u.lang = 'pt-BR'
  window.speechSynthesis.speak(u)
}
export const speechOutputSupported = canSpeak
