import { ArrowUp, Bot, CalendarCheck, Mic, MicOff, RotateCcw, ShieldCheck, Sparkles, Target, Volume2, Wallet, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { PageHeader } from '@/components/ui/page-header'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { ActionCardView } from '@/features/assistant/action-card'
import { AI_ENABLED, AI_LATER } from '@/features/assistant/ai-flag'
import { aiConsent, chatStore, useAiConsent, useChat, type UiMessage } from '@/features/assistant/chat-store'
import { ask, confirmCard, type AiAccess } from '@/features/assistant/controller'
import type { Button } from '@/features/assistant/local-intents'
import { RichText } from '@/features/assistant/rich-text'
import { speak, speechOutputSupported, useDictation } from '@/features/assistant/use-speech'
import { useAuth } from '@/features/auth/use-auth'
import { openNewGoal } from '@/features/goals/goal-editor-store'
import { supabase } from '@/lib/supabase'

const SUGGESTIONS = [
  'Quais contas vencem nos próximos sete dias?',
  'Quanto posso gastar neste fim de semana?',
  'Quanto gastei com alimentação este mês?',
  'Organize minha semana',
  'Me ajude a organizar minhas prioridades',
  'Adicione uma tarefa para amanhã às 10h',
  'Registre Mc Donalds - 80 reais',
  'Quero economizar para uma viagem',
]

/** Assistente: na parte 2 (com IA). Até lá, a tela explica o que vem. */
export function AssistantPage() {
  return AI_ENABLED ? <AssistantChat /> : <AssistantSoon />
}

const BENEFITS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Wallet, title: 'Pergunte sobre seu dinheiro', text: '"Quanto gastei com comida este mês?" A resposta vem na hora, a partir dos seus lançamentos.' },
  { icon: Mic, title: 'Registre falando', text: 'Diga "Uber 23 ontem" ou "dentista sexta 15h" e ele lança ou agenda para você.' },
  { icon: CalendarCheck, title: 'Organize sua semana', text: 'Ele sugere a ordem das tarefas e compromissos, pelos prazos e prioridades.' },
  { icon: Target, title: 'Planeje suas metas', text: 'Diga quanto quer juntar e até quando. Ele calcula quanto guardar por mês.' },
  { icon: ShieldCheck, title: 'Você no controle', text: 'Nada é salvo sem você confirmar. E dá para desligar a IA quando quiser.' },
]

function AssistantSoon() {
  return (
    <div className="space-y-6 pb-4">
      <PageHeader title="Assistente" />
      <LumeSurface radius="lg" className="space-y-3 p-5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-lume-aux font-medium text-accent-2">
          <Sparkles className="size-3.5" aria-hidden /> Próxima versão
        </span>
        <h2 className="text-lume-section font-semibold">Um assistente com IA para o seu dia a dia</h2>
        <p className="text-lume-body text-fg-2">Em breve, você conversa com o LUME como fala com uma pessoa. Ele conhece seus dados e ajuda a decidir.</p>
      </LumeSurface>
      <ul className="space-y-3" aria-label="O que o assistente vai fazer">
        {BENEFITS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-start gap-3.5 rounded-[var(--lume-radius-md)] border border-line bg-surface p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-2"><Icon className="size-5" aria-hidden /></span>
            <span className="min-w-0 space-y-1">
              <span className="block text-lume-card font-medium">{title}</span>
              <span className="block text-lume-body text-fg-2">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Conversa por texto ou voz; ações só com confirmação (parte 2). */
function AssistantChat() {
  const { messages } = useChat()
  const consent = useAiConsent()
  const { session } = useAuth()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [now] = useState(() => new Date())
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const hasAccount = !!(supabase && session)
  const ai: AiAccess = AI_ENABLED && hasAccount && consent === 'on' ? { sb: supabase! } : null

  const send = async (q: string) => {
    if (!q.trim() || busy) return
    setText('')
    setBusy(true)
    try {
      await ask(q, ai)
    } finally {
      setBusy(false)
    }
  }
  const dictation = useDictation((t, final) => {
    setText(t)
    if (final && t.trim()) void send(t)
  })

  useEffect(() => {
    // Rola até o fim da página: o campo de envio fica fixo por cima do fim da conversa.
    if (endRef.current) window.scrollTo?.({ top: document.documentElement.scrollHeight })
  }, [messages.length, busy])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void send(text)
  }
  const pendingCount = (m: UiMessage) => m.cards?.filter((c) => c.status === 'pending').length ?? 0

  return (
    <div className="flex min-h-[calc(100dvh-9rem)] flex-col lg:min-h-[calc(100dvh-4rem)]">
      <PageHeader
        title="Assistente"
        action={
          messages.length ? (
            <button type="button" onClick={() => chatStore.clear()} className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-lume-body text-fg-2 hover:bg-surface-2 hover:text-fg">
              <RotateCcw className="size-4" aria-hidden /> Nova conversa
            </button>
          ) : undefined
        }
      />

      <div className="mx-auto w-full max-w-2xl flex-1 space-y-4 pt-5" aria-live="polite">
        {!messages.length ? <Welcome onPick={(q) => void send(q)} /> : null}
        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="flex justify-end">
              <p className="max-w-[85%] whitespace-pre-wrap rounded-[1.25rem] rounded-br-md bg-[color-mix(in_oklab,var(--accent)_26%,var(--surface))] px-4 py-2.5 text-lume-body">{m.text}</p>
            </div>
          ) : (
            <div key={m.id} className="flex gap-2.5">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-2" aria-hidden>
                {m.ai ? <Sparkles className="size-4" /> : <Bot className="size-4" />}
              </span>
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className={`text-lume-body ${m.error ? 'text-[var(--lume-danger)]' : ''}`}>
                  <RichText text={m.text} />
                </div>
                {m.cards?.map((c) => <ActionCardView key={c.id} messageId={m.id} card={c} now={now} />)}
                {pendingCount(m) > 1 ? (
                  <button type="button" onClick={() => m.cards!.forEach((c) => confirmCard(m.id, c))} className="min-h-10 text-lume-body font-medium text-accent-2 hover:text-fg">
                    Confirmar todas ({pendingCount(m)})
                  </button>
                ) : null}
                <div className="flex flex-wrap items-center gap-2">
                  {m.buttons?.map((b) => <ReplyButton key={b.label} button={b} />)}
                  {speechOutputSupported() && !m.error ? (
                    <button type="button" onClick={() => speak(m.text)} aria-label="Ouvir resposta" className="inline-flex size-9 items-center justify-center rounded-full text-fg-3 hover:bg-surface-2 hover:text-fg">
                      <Volume2 className="size-4" aria-hidden />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ),
        )}
        {busy ? (
          <p className="flex items-center gap-2 pl-10 text-lume-body text-fg-3" role="status">
            <span className="size-2 animate-pulse rounded-full bg-accent-2" aria-hidden /> Pensando…
          </p>
        ) : null}
        <div ref={endRef} />
      </div>

      <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 mx-auto mt-4 w-full max-w-2xl space-y-2 rounded-t-[1.6rem] bg-[linear-gradient(to_bottom,transparent,var(--bg)_1.25rem)] pt-5 lg:bottom-4">
        <AiNotice hasAccount={hasAccount} consent={consent} />
        {dictation.error ? <p role="alert" className="text-lume-aux text-[var(--lume-danger)]">{dictation.error}</p> : null}
        <form onSubmit={submit} className="flex items-end gap-2 rounded-[1.6rem] border border-line-strong bg-surface p-1.5 shadow-[var(--lume-shadow-card)]">
          <textarea
            ref={inputRef}
            value={text}
            rows={1}
            maxLength={2000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void send(text)
              }
            }}
            placeholder={dictation.listening ? 'Ouvindo…' : 'Pergunte ou peça algo…'}
            aria-label="Mensagem para o assistente"
            className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-3.5 py-2.5 text-base text-fg placeholder:text-fg-3 focus:outline-none"
          />
          {dictation.supported ? (
            <button type="button" onClick={dictation.listening ? dictation.stop : dictation.start} aria-label={dictation.listening ? 'Parar de ouvir' : 'Falar'} aria-pressed={dictation.listening}
              className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full transition ${dictation.listening ? 'bg-[var(--lume-coral)] text-white' : 'text-fg-2 hover:bg-surface-2 hover:text-fg'}`}>
              {dictation.listening ? <MicOff className="size-5" aria-hidden /> : <Mic className="size-5" aria-hidden />}
            </button>
          ) : null}
          <button type="submit" disabled={!text.trim() || busy} aria-label="Enviar" className="lume-grad-button inline-flex size-11 shrink-0 items-center justify-center rounded-full text-white transition active:scale-90 disabled:opacity-40">
            <ArrowUp className="size-5" aria-hidden />
          </button>
        </form>
      </div>
    </div>
  )
}

function Welcome({ onPick }: { onPick: (q: string) => void }) {
  return (
    <div className="space-y-4">
      <LumeSurface radius="lg" className="flex items-start gap-3 p-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-[0.9rem] bg-accent-soft text-accent-2"><Sparkles className="size-5" aria-hidden /></span>
        <div>
          <p className="text-lume-card font-medium">Oi! Como posso ajudar?</p>
          <p className="text-lume-body text-fg-2">Respondo com os seus dados do LUME. Antes de criar ou mudar qualquer coisa, mostro o que entendi para você confirmar.</p>
        </div>
      </LumeSurface>
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" onClick={() => onPick(s)} className="min-h-10 rounded-full border border-line bg-surface px-3.5 text-left text-lume-body text-fg-2 transition hover:border-line-strong hover:text-fg">
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}

function ReplyButton({ button }: { button: Button }) {
  const navigate = useNavigate()
  const go = () => (button.kind === 'link' ? navigate(button.url) : openNewGoal(button.draft))
  return (
    <button type="button" onClick={go} className="inline-flex min-h-9 items-center rounded-full border border-line-strong bg-surface px-3.5 text-lume-body font-medium text-accent-2 hover:text-fg">
      {button.label}
    </button>
  )
}

/** Explica e pede permissão antes de usar a IA (dados vão ao provedor). */
function AiNotice({ hasAccount, consent }: { hasAccount: boolean; consent: 'on' | 'off' | null }) {
  const [open, setOpen] = useState(false)
  const text = useMemo(
    () => 'Perguntas que o LUME não entende sozinho podem ser respondidas por IA (Claude, da Anthropic). Para isso, a pergunta e os dados que ela consultar (como gastos, contas e tarefas) são enviados ao provedor. Nada é salvo sem a sua confirmação, e a IA não acessa senhas nem bancos.',
    [],
  )
  if (!AI_ENABLED)
    return (
      <p className="flex items-start gap-1.5 px-2 text-lume-aux text-fg-3">
        <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent-2" aria-hidden />
        <span>{AI_LATER} Por enquanto, respondo as perguntas do dia a dia e registro gastos, tarefas e compromissos.</span>
      </p>
    )
  if (!hasAccount) return <p className="px-2 text-lume-aux text-fg-3">Perguntas mais abertas usam IA e precisam de conta (em <Link to="/perfil" className="text-accent-2">Perfil</Link>). As do dia a dia funcionam aqui mesmo.</p>
  if (consent === null || open)
    return (
      <LumeSurface radius="md" className="space-y-2 px-4 py-3">
        <p className="flex items-center gap-1.5 text-lume-body font-medium"><ShieldCheck className="size-4 text-accent-2" aria-hidden /> Respostas com IA (opcional)</p>
        <p className="text-lume-aux text-fg-2">{text}</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => (aiConsent.set('on'), setOpen(false))} className="lume-grad-button min-h-9 rounded-full px-4 text-lume-body font-medium text-white">Usar IA</button>
          <button type="button" onClick={() => (aiConsent.set('off'), setOpen(false))} className="min-h-9 rounded-full px-3 text-lume-body text-fg-2 hover:text-fg">Agora não</button>
        </div>
      </LumeSurface>
    )
  return (
    <p className="px-2 text-lume-aux text-fg-3">
      {consent === 'on' ? 'IA ligada para perguntas abertas.' : 'IA desligada: respondo só o que entendo sozinho.'}{' '}
      <button type="button" onClick={() => setOpen(true)} className="text-accent-2 hover:text-fg">{consent === 'on' ? 'Desligar' : 'Ligar'}</button>
    </p>
  )
}
