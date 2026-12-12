'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useAvatarConversation } from '@/hooks/useAvatarConversation';
import type { Character } from '@/types/character';

const BLOCKED_CODES = [
  'PROVIDER_NOT_CONFIGURED',
  'PROVIDER_NOT_IMPLEMENTED',
  'AVATAR_NOT_CONFIGURED',
  'AVATAR_INACTIVE',
  'PLANS_NOT_APPROVED',
];

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

const MODE_OPTIONS: { id: string; label: string }[] = [
  { id: 'normal', label: 'Normal conversation' },
  { id: 'storytelling', label: 'Storytelling' },
  { id: 'roleplay', label: 'Roleplay' },
  { id: 'games', label: 'Interactive games' },
  { id: 'learning', label: 'Learning and questions' },
  { id: 'entertainment', label: 'Entertainment' },
];

const PACE_LABEL: Record<string, string> = { '-2': 'much slower', '-1': 'slower', '1': 'faster', '2': 'much faster' };

/** Colour + wording for an action outcome. "Dispatched" is not "done": it is only a request to the avatar. */
function statusStyle(status: string): { dot: string; text: string; label: string } {
  switch (status) {
    case 'applied':
    case 'executed':
      return { dot: 'bg-emerald-400', text: 'text-emerald-200', label: 'Done' };
    case 'partial':
      return { dot: 'bg-amber-400', text: 'text-amber-200', label: 'Partly' };
    case 'dispatched':
      return { dot: 'bg-sky-400', text: 'text-sky-200', label: 'Sent' };
    case 'unsupported_by_provider':
    case 'unsupported_by_character':
      return { dot: 'bg-amber-400', text: 'text-amber-200', label: 'Not available' };
    case 'disabled':
      return { dot: 'bg-neutral-400', text: 'text-neutral-300', label: 'Turned off' };
    case 'rate_limited':
      return { dot: 'bg-amber-400', text: 'text-amber-200', label: 'Slow down' };
    default:
      return { dot: 'bg-rose-400', text: 'text-rose-200', label: 'Not done' };
  }
}

export function AvatarVideoCallScreen({ character }: { character: Character }) {
  const a = useAvatarConversation(character.slug);
  const [showChat, setShowChat] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [text, setText] = useState('');
  const [toast, setToast] = useState<typeof a.lastActions>([]);
  const greetedRef = useRef(false);

  // Show the latest recognised command(s) for a few seconds.
  useEffect(() => {
    if (a.lastActions.length === 0) return;
    setToast(a.lastActions);
    const t = setTimeout(() => setToast([]), 7000);
    return () => clearTimeout(t);
  }, [a.lastActions]);

  // The character speaks its configured greeting once, after the live connection is established.
  useEffect(() => {
    if (a.phase === 'live' && !greetedRef.current) {
      greetedRef.current = true;
      void a.speakGreeting();
    }
    if (a.phase === 'idle' || a.phase === 'ended' || a.phase === 'error') greetedRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.phase]);

  const live = a.phase === 'live' || a.phase === 'reconnecting';
  const blocked = a.error && BLOCKED_CODES.includes(a.error.code);

  const status =
    a.phase === 'connecting'
      ? 'Connecting to live avatar…'
      : a.phase === 'reconnecting'
      ? 'Connection interrupted — reconnecting…'
      : a.recording
      ? 'Listening…'
      : a.commandBusy
      ? 'Applying command…'
      : a.thinking
      ? `${character.displayName} is thinking…`
      : a.avatarSpeaking
      ? `${character.displayName} is speaking`
      : a.phase === 'live'
      ? 'Live'
      : a.phase === 'ended'
      ? 'Session ended'
      : 'Not connected';

  const lastSpoken = [...a.captions].reverse().find((c) => c.role === 'assistant');
  const available = a.actionSupport.filter((x) => x.status === 'available');
  const unavailable = a.actionSupport.filter((x) => x.status !== 'available');

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col bg-black text-white">
      {/* Header */}
      <header className="relative z-20 flex items-center justify-between gap-3 p-4 sm:p-6">
        <Link
          href={`/characters/${character.slug}`}
          className="rounded-full border border-white/10 bg-black/50 px-4 py-2 text-sm text-white/90 backdrop-blur-md hover:bg-white/10"
        >
          ← Back
        </Link>
        <div className="min-w-0 text-center">
          <h1 className="truncate text-base font-bold sm:text-lg">{character.displayName}</h1>
          <p className="text-xs text-white/70" aria-live="polite">{status}</p>
          {live && (
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
              <label className="sr-only" htmlFor="mode-select">Conversation mode</label>
              <select
                id="mode-select"
                value={a.interaction.mode}
                disabled={a.commandBusy || a.phase !== 'live'}
                onChange={(e) => void a.setMode(e.target.value)}
                className="rounded-full border border-white/15 bg-black/60 px-3 py-1 text-xs text-white outline-none backdrop-blur-md focus:border-[var(--color-accent-purple)] disabled:opacity-60"
              >
                {MODE_OPTIONS.map((m) => {
                  const ok = a.supportedModes.length === 0 || a.supportedModes.includes(m.id);
                  return (
                    <option key={m.id} value={m.id} disabled={!ok}>
                      {m.label}{ok ? '' : ` — not for ${character.displayName}`}
                    </option>
                  );
                })}
              </select>
              {a.interaction.mood && (
                <span className="rounded-full border border-white/10 bg-black/50 px-2.5 py-1 text-[11px] text-white/80">Mood: {a.interaction.mood}</span>
              )}
              {a.interaction.paceLevel !== 0 && (
                <span className="rounded-full border border-white/10 bg-black/50 px-2.5 py-1 text-[11px] text-white/80">
                  Pace: {PACE_LABEL[String(a.interaction.paceLevel)]}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs">
          {live && (
            <span className="rounded-full border border-white/10 bg-black/60 px-3 py-1.5 font-mono">
              {fmt(a.elapsedSeconds)}
              {a.remainingSeconds !== null && (
                <span className="ml-2 text-white/50">{Math.ceil(a.remainingSeconds / 60)}m left</span>
              )}
            </span>
          )}
        </div>
      </header>

      {/* Stage: ONLY the provider's live stream appears here. No portrait/prerecorded stand-in. */}
      <main className="relative flex flex-1 items-center justify-center overflow-hidden">
        <video
          ref={a.videoRef}
          autoPlay
          playsInline
          className={cn('h-full w-full object-contain', live ? 'opacity-100' : 'opacity-0')}
        />
        <audio ref={a.audioRef} autoPlay />

        {!live && (
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-neutral-900/90 p-6 shadow-2xl">
              <div className="mb-4 flex items-center gap-4">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10">
                  <Image src={character.referenceImage} alt="" fill sizes="64px" className="object-cover" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Live video with {character.displayName}</h2>
                  <p className="text-xs text-white/60">Not connected. Video starts only when you press Start.</p>
                </div>
              </div>

              {blocked ? (
                <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200" role="alert">
                  <p className="font-semibold">Live video is not available yet</p>
                  <p className="mt-1">{a.error?.message}</p>
                  <p className="mt-2 text-xs text-amber-300/80">
                    Real provider testing is blocked until valid provider credentials, a registered avatar for this
                    character, and approved video plans are in place. (code: {a.error?.code})
                  </p>
                </div>
              ) : a.error ? (
                <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200" role="alert">
                  <p>{a.error.message}</p>
                  {a.error.canReplace && (
                    <button
                      type="button"
                      onClick={() => a.begin({ replaceExisting: true })}
                      className="mt-3 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium hover:bg-rose-500"
                    >
                      End my other session and continue
                    </button>
                  )}
                </div>
              ) : null}

              <ul className="mb-5 space-y-2 text-xs leading-relaxed text-white/70">
                <li>
                  <strong className="text-white/90">Microphone:</strong> your browser will ask for permission when you
                  press Start. Your mic records only while you tap <em>Talk</em>, and a red “Recording” indicator is
                  shown whenever it does.
                </li>
                <li>
                  <strong className="text-white/90">Camera:</strong> not used. Nothing from your camera is accessed.
                </li>
                <li>
                  <strong className="text-white/90">Your voice:</strong> each clip is sent to our speech-to-text
                  provider to be transcribed, then discarded by us. The transcript is saved to your conversation
                  history. Third-party providers apply their own retention policies.
                </li>
                <li>
                  <strong className="text-white/90">Usage:</strong> connected time is measured by our server and counted
                  against your video allowance.
                </li>
                <li>
                  {character.displayName} is a fictional, AI-generated adult character, not a real person. You must be
                  18 or older to use this feature.
                </li>
              </ul>

              <button
                type="button"
                onClick={() => a.begin()}
                disabled={a.phase === 'connecting'}
                className="w-full rounded-xl bg-gradient-to-r from-[var(--color-accent-purple)] to-[var(--color-accent-pink)] px-6 py-3 font-semibold disabled:opacity-60"
              >
                {a.phase === 'connecting' ? 'Connecting…' : a.phase === 'ended' ? 'Start a new session' : 'I agree — Start live session'}
              </button>
            </div>
          </div>
        )}

        {a.phase === 'reconnecting' && (
          <div className="absolute inset-x-0 top-4 mx-auto w-fit rounded-full bg-amber-500/90 px-4 py-2 text-sm font-medium text-black" role="status">
            Reconnecting…
          </div>
        )}

        {live && a.error && (
          <div className="absolute inset-x-4 bottom-28 mx-auto max-w-md rounded-xl border border-rose-500/40 bg-black/80 p-3 text-sm text-rose-200" role="alert">
            {a.error.message}
          </div>
        )}

        {/* Live captions */}
        {live && lastSpoken && (
          <div className="pointer-events-none absolute inset-x-4 bottom-24 mx-auto max-w-2xl text-center">
            <p className="inline-block rounded-xl bg-black/70 px-4 py-2 text-sm backdrop-blur-md sm:text-base">
              {lastSpoken.text}
            </p>
          </div>
        )}

        {/* Command indicator: what the app understood and what actually happened */}
        {live && toast.length > 0 && (
          <div className="absolute inset-x-4 top-3 z-20 mx-auto flex max-w-md flex-col gap-1.5" role="status" aria-live="polite">
            {toast.map((t, i) => {
              const st = statusStyle(t.status);
              return (
                <div key={`${t.logId ?? t.actionId}_${i}`} className="flex items-start gap-2 rounded-xl border border-white/10 bg-black/80 px-3 py-2 text-xs backdrop-blur-md">
                  <span className={cn('mt-1 h-2 w-2 shrink-0 rounded-full', st.dot)} />
                  <span className="min-w-0">
                    <span className="font-semibold">{t.name}</span>
                    <span className={cn('ml-2 text-[10px] uppercase tracking-wide', st.text)}>{st.label}</span>
                    <span className="mt-0.5 block text-white/70">{t.message}</span>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Privacy indicators */}
      {live && (
        <div className="absolute left-4 top-20 z-20 flex flex-col gap-2 text-xs sm:left-6">
          <span className={cn('flex items-center gap-2 rounded-full border px-3 py-1 backdrop-blur-md',
            a.recording ? 'border-rose-500/50 bg-rose-500/20 text-rose-200' : 'border-white/10 bg-black/50 text-white/70')}>
            <span className={cn('h-2 w-2 rounded-full', a.recording ? 'animate-pulse bg-rose-500' : a.micMuted ? 'bg-amber-400' : 'bg-emerald-400')} />
            {a.recording ? 'Recording' : a.micMuted ? 'Mic muted' : 'Mic ready (not recording)'}
          </span>
          {a.tone && <span className="rounded-full border border-white/10 bg-black/50 px-3 py-1 text-white/70">Tone: {a.tone}</span>}
        </div>
      )}

      {/* Chat panel */}
      {showChat && live && (
        <aside className="absolute inset-y-0 right-0 z-30 flex w-full max-w-sm flex-col border-l border-white/10 bg-neutral-950/95 p-4 backdrop-blur-xl">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Conversation</h2>
            <button type="button" onClick={() => setShowChat(false)} className="text-white/60 hover:text-white" aria-label="Close chat">✕</button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto text-sm">
            {a.captions.map((c) =>
              c.role === 'action' ? (
                <div key={c.id} className="flex items-start gap-2 px-1 text-xs text-white/60">
                  <span className={cn('mt-1 h-1.5 w-1.5 shrink-0 rounded-full', statusStyle(c.status ?? '').dot)} />
                  <span>{c.text}</span>
                </div>
              ) : (
                <div key={c.id} className={cn('rounded-lg p-2', c.role === 'user' ? 'ml-6 bg-[var(--color-accent-purple)]/25' : 'mr-6 bg-white/5')}>
                  {c.text}
                </div>
              )
            )}
          </div>

          {/* What can I say? Honest per-avatar list. */}
          <div className="mt-3 border-t border-white/10 pt-3">
            <button type="button" onClick={() => setShowHelp((v) => !v)} aria-expanded={showHelp} className="text-xs text-white/70 underline">
              {showHelp ? 'Hide' : 'What can I say?'}
            </button>
            {showHelp && (
              <div className="mt-2 max-h-48 space-y-2 overflow-y-auto text-[11px] text-white/70">
                <p>
                  Try: “Tell me a funny story”, “Let’s play a guessing game”, “Speak more slowly”, “Change your mood to cheerful”,
                  “Let’s pretend we are in a fantasy world”, “Stop talking”.
                </p>
                {available.length > 0 && (
                  <p><span className="text-emerald-300">Works on this avatar:</span> {available.map((x) => x.name).join(', ')}.</p>
                )}
                {unavailable.length > 0 && (
                  <p>
                    <span className="text-amber-300">Not available here:</span> {unavailable.map((x) => x.name).join(', ')}.
                    {character.displayName} will answer in words instead and will not pretend to do them.
                  </p>
                )}
              </div>
            )}
          </div>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) {
                void a.sendText(text.trim());
                setText('');
              }
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={2000}
              placeholder="Type to the character…"
              className="flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm outline-none focus:border-[var(--color-accent-purple)]"
            />
            <button type="submit" className="rounded-lg bg-[var(--color-accent-purple)] px-3 py-2 text-sm">Send</button>
          </form>
        </aside>
      )}

      {/* Controls */}
      {live && (
        <footer className="relative z-20 flex flex-wrap items-center justify-center gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:gap-4">
          <button type="button" onClick={a.toggleMic} aria-pressed={a.micMuted}
            className={cn('rounded-full border px-4 py-3 text-sm', a.micMuted ? 'border-amber-500/50 bg-amber-500/20 text-amber-200' : 'border-white/10 bg-white/10')}>
            {a.micMuted ? 'Unmute mic' : 'Mute mic'}
          </button>

          <button type="button"
            onClick={() => (a.recording ? a.stopRecording() : a.startRecording())}
            disabled={a.micMuted || a.thinking || a.phase !== 'live'}
            aria-pressed={a.recording}
            className={cn('min-w-28 rounded-full px-6 py-4 text-base font-semibold disabled:opacity-40',
              a.recording ? 'bg-rose-600' : 'bg-gradient-to-r from-[var(--color-accent-purple)] to-[var(--color-accent-pink)]')}>
            {a.recording ? 'Send' : 'Talk'}
          </button>

          <button type="button" onClick={a.interrupt} disabled={!a.avatarSpeaking}
            className="rounded-full border border-white/10 bg-white/10 px-4 py-3 text-sm disabled:opacity-40">
            Interrupt
          </button>

          <button type="button" onClick={a.toggleOutput} aria-pressed={a.outputMuted}
            className="rounded-full border border-white/10 bg-white/10 px-4 py-3 text-sm">
            {a.outputMuted ? 'Unmute sound' : 'Mute sound'}
          </button>

          <button type="button" onClick={() => setShowChat((v) => !v)}
            className="rounded-full border border-white/10 bg-white/10 px-4 py-3 text-sm">
            Chat
          </button>

          <button type="button" onClick={() => void a.end()}
            className="rounded-full bg-rose-600 px-5 py-3 text-sm font-semibold hover:bg-rose-500">
            End
          </button>
        </footer>
      )}
    </div>
  );
}
