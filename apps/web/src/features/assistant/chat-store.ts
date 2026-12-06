import { useSyncExternalStore } from 'react'

import type { ChatMessage } from '../../../../../supabase/functions/_shared/assistant-tools'
import type { AssistantAction } from './actions'
import type { Awaiting, Button } from './local-intents'

/**
 * Conversa com o assistente: fica SÓ neste aparelho (não vai para o banco) e é
 * apagada ao sair da conta. `transcript` é o histórico no formato da IA (com o
 * raciocínio devolvido intacto, como a API exige); `messages`, o que a tela mostra.
 */
export type ActionCard = { id: string; action: AssistantAction; status: 'pending' | 'done' | 'cancelled' | 'error'; result?: string; url?: string; fromAI?: boolean }
export type UiMessage = { id: string; role: 'user' | 'assistant'; text: string; cards?: ActionCard[]; buttons?: Button[]; error?: boolean; ai?: boolean; at: string }
type State = { messages: UiMessage[]; transcript: ChatMessage[]; awaiting: Awaiting | null; notes: string[] }

const KEY = 'lume.assistant.v1'
const CONSENT = 'lume.assistant-ai.v1'
const MAX_UI = 80
const EMPTY: State = { messages: [], transcript: [], awaiting: null, notes: [] }
let cache: State | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function read(): State {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<State> | null
    if (!raw || !Array.isArray(raw.messages)) return EMPTY
    return { messages: raw.messages, transcript: Array.isArray(raw.transcript) ? raw.transcript : [], awaiting: raw.awaiting ?? null, notes: Array.isArray(raw.notes) ? raw.notes : [] }
  } catch {
    return EMPTY
  }
}
function write(next: State) {
  cache = { ...next, messages: next.messages.slice(-MAX_UI) }
  try {
    localStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    // sem espaço: a conversa vale nesta sessão
  }
  emit()
}

export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

export const chatStore = {
  get: () => (cache ??= read()),
  add(m: Omit<UiMessage, 'id' | 'at'>) {
    const msg: UiMessage = { ...m, id: newId(), at: new Date().toISOString() }
    write({ ...chatStore.get(), messages: [...chatStore.get().messages, msg] })
    return msg
  },
  setAwaiting(awaiting: Awaiting | null) {
    write({ ...chatStore.get(), awaiting })
  },
  setTranscript(transcript: ChatMessage[]) {
    write({ ...chatStore.get(), transcript })
  },
  /** Notas para a IA saber o que a pessoa confirmou ou recusou nos cartões. */
  takeNotes() {
    const notes = chatStore.get().notes
    if (notes.length) write({ ...chatStore.get(), notes: [] })
    return notes
  },
  updateCard(messageId: string, cardId: string, patch: Partial<ActionCard>) {
    const s = chatStore.get()
    let note: string | null = null
    const messages = s.messages.map((m) =>
      m.id !== messageId
        ? m
        : {
            ...m,
            cards: m.cards?.map((c) => {
              if (c.id !== cardId) return c
              const next = { ...c, ...patch }
              if (c.fromAI && patch.status && patch.status !== 'pending') note = patch.status === 'done' ? `confirmou: ${next.result ?? ''}` : patch.status === 'cancelled' ? 'recusou uma ação preparada' : `falhou: ${next.result ?? ''}`
              return next
            }),
          },
    )
    write({ ...s, messages, notes: note ? [...s.notes, note].slice(-10) : s.notes })
  },
  clear() {
    cache = EMPTY
    try {
      localStorage.removeItem(KEY)
    } catch {
      // nada
    }
    emit()
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  /** Só para testes. */
  reset() {
    cache = null
  },
}

export const useChat = () => useSyncExternalStore(chatStore.subscribe, chatStore.get, chatStore.get)

/** Consentimento para usar a IA (as perguntas e os dados consultados vão ao provedor). */
let consentCache: string | null | undefined
const consentListeners = new Set<() => void>()
const readConsent = () => {
  if (consentCache === undefined) {
    try {
      consentCache = localStorage.getItem(CONSENT)
    } catch {
      consentCache = null
    }
  }
  return consentCache
}
export const aiConsent = {
  get: (): 'on' | 'off' | null => (readConsent() === 'on' ? 'on' : readConsent() === 'off' ? 'off' : null),
  set(v: 'on' | 'off' | null) {
    consentCache = v
    try {
      if (v) localStorage.setItem(CONSENT, v)
      else localStorage.removeItem(CONSENT)
    } catch {
      // nada
    }
    consentListeners.forEach((l) => l())
  },
  reset() {
    consentCache = undefined
  },
}
export const useAiConsent = () =>
  useSyncExternalStore((l) => (consentListeners.add(l), () => consentListeners.delete(l)), aiConsent.get, aiConsent.get)
