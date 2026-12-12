'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useVoiceConversation, type VoiceState } from '@/hooks/useVoiceConversation';
import type { Character } from '@/types/character';

interface VoiceCallScreenProps {
  character: Character;
  onExit?: () => void;
}

export function VoiceCallScreen({ character, onExit }: VoiceCallScreenProps) {
  const [showTranscript, setShowTranscript] = useState(false);
  const [manualInput, setManualInput] = useState('');

  const {
    state,
    isMuted,
    currentEmotion,
    transcripts,
    activeAISpeech,
    callDuration,
    waveformLevels,
    isDevMode,
    startCall,
    endCall,
    toggleMute,
    interrupt,
    finishSpeechTurn,
    sendManualSpeech,
  } = useVoiceConversation({
    characterSlug: character.slug,
  });

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusText = (voiceState: VoiceState) => {
    switch (voiceState) {
      case 'connecting':
        return 'Connecting to neural voice...';
      case 'listening':
        return isMuted ? 'Microphone Muted' : 'Listening to you...';
      case 'thinking':
        return `${character.displayName} is thinking...`;
      case 'speaking':
        return `${character.displayName} is speaking...`;
      case 'error':
        return 'Connection interrupted';
      case 'idle':
      default:
        return 'Ready to connect';
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    sendManualSpeech(manualInput.trim());
    setManualInput('');
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-[var(--color-background)] text-white">
      {/* ── Background Glow & Ambience ── */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className={cn(
            'absolute -top-32 left-1/2 h-[600px] w-[600px] -translate-x-1/2 rounded-full opacity-20 blur-[140px] transition-all duration-1000',
            state === 'speaking'
              ? 'bg-[var(--color-accent-pink)] scale-110 opacity-30'
              : state === 'listening'
              ? 'bg-[var(--color-accent-purple)] scale-100'
              : 'bg-purple-900/40'
          )}
        />
        <div className="absolute bottom-0 right-0 h-[400px] w-[400px] rounded-full bg-[var(--color-accent-purple)]/15 blur-[120px]" />
      </div>

      {/* ── Top Header Navigation ── */}
      <header className="relative z-10 flex items-center justify-between p-6 sm:px-10">
        <Link
          href={`/characters/${character.slug}`}
          onClick={endCall}
          className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/80 backdrop-blur-md transition-all hover:bg-white/10 hover:text-white"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          <span>Exit Call</span>
        </Link>

        {/* Live Call Duration / Status */}
        <div className="flex items-center gap-3">
          {state !== 'idle' && (
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-3.5 py-1.5 text-xs font-medium tracking-wide backdrop-blur-md">
              <span className="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
              <span className="font-mono text-emerald-300">{formatDuration(callDuration)}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowTranscript(!showTranscript)}
            className={cn(
              'flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-md transition-colors',
              showTranscript
                ? 'border-[var(--color-accent-purple)] bg-[var(--color-accent-purple)]/20 text-white'
                : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
            )}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>Transcript</span>
          </button>
        </div>
      </header>

      {/* ── Dev Mode Banner ── */}
      {isDevMode && (
        <div className="relative z-10 mx-auto max-w-md rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-300 backdrop-blur-md">
          <span className="font-semibold">Dev Audio Adapter:</span> Synthesized vocal formants active. Add <code className="rounded bg-black/40 px-1">ELEVENLABS_API_KEY</code> or <code className="rounded bg-black/40 px-1">OPENAI_API_KEY</code> for photorealistic neural voice.
        </div>
      )}

      {/* ── Center Stage: Avatar & Visualizer ── */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center p-6 text-center">
        {/* Avatar Portrait with Pulse Rings */}
        <div className="relative mb-6">
          {/* Animated Glow Rings when AI speaks */}
          {state === 'speaking' && (
            <>
              <motion.div
                animate={{ scale: [1, 1.25, 1], opacity: [0.6, 0.1, 0.6] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -inset-4 rounded-full bg-gradient-to-tr from-[var(--color-accent-purple)] to-[var(--color-accent-pink)] blur-md"
              />
              <motion.div
                animate={{ scale: [1, 1.45, 1], opacity: [0.4, 0.05, 0.4] }}
                transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
                className="absolute -inset-8 rounded-full bg-[var(--color-accent-pink)]/40 blur-xl"
              />
            </>
          )}

          {/* Listening Glow Ring when user speaks */}
          {state === 'listening' && (
            <motion.div
              animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0.2, 0.5] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -inset-3 rounded-full bg-emerald-500/30 blur-md"
            />
          )}

          {/* Portrait Image Circle */}
          <div className="relative h-44 w-44 overflow-hidden rounded-full border-2 border-white/20 shadow-2xl sm:h-52 sm:w-52">
            <Image
              src={character.referenceImage}
              alt={character.displayName}
              fill
              sizes="208px"
              priority
              className={cn(
                'object-cover transition-transform duration-700',
                state === 'speaking' ? 'scale-105' : 'scale-100'
              )}
            />
          </div>
        </div>

        {/* Character Name & Status */}
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{character.displayName}</h1>
        <p className="mt-1 text-sm text-white/60">{getStatusText(state)}</p>

        {/* Emotion & Expression Pill */}
        {currentEmotion && (
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/80 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent-pink)]" />
            <span className="capitalize">{currentEmotion.label}</span>
            <span className="text-white/40">•</span>
            <span className="italic text-white/60">{currentEmotion.expression}</span>
          </div>
        )}

        {/* ── Reactive Audio Waveform Visualizer ── */}
        <div className="my-8 flex h-16 items-center justify-center gap-1.5 sm:gap-2">
          {waveformLevels.map((lvl, idx) => (
            <motion.div
              key={idx}
              animate={{
                height: state === 'speaking' || state === 'listening' ? Math.max(12, lvl * 56) : 6,
                backgroundColor:
                  state === 'speaking'
                    ? '#ec4899'
                    : state === 'listening'
                    ? '#10b981'
                    : 'rgba(255, 255, 255, 0.2)',
              }}
              transition={{ type: 'spring', stiffness: 350, damping: 20 }}
              className="w-1.5 rounded-full sm:w-2"
            />
          ))}
        </div>

        {/* Live Speech Bubble / Subtitle */}
        {activeAISpeech && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-lg rounded-2xl border border-white/10 bg-black/60 p-4 text-center text-sm leading-relaxed text-white/90 shadow-xl backdrop-blur-md sm:text-base"
          >
            &ldquo;{activeAISpeech}&rdquo;
          </motion.div>
        )}
      </main>

      {/* ── Slide-Out Live Transcript Overlay ── */}
      <AnimatePresence>
        {showTranscript && (
          <motion.aside
            initial={{ opacity: 0, x: 300 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 300 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-white/10 bg-[var(--color-surface)]/95 p-6 shadow-2xl backdrop-blur-xl sm:w-96"
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-white/70">Conversation Transcript</h2>
              <button
                type="button"
                onClick={() => setShowTranscript(false)}
                className="rounded-lg p-1 text-white/60 hover:text-white"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {transcripts.length === 0 ? (
                <p className="mt-12 text-center text-xs text-white/40">No dialogue recorded yet.</p>
              ) : (
                transcripts.map((t) => (
                  <div
                    key={t.id}
                    className={cn(
                      'rounded-xl p-3 text-xs leading-relaxed',
                      t.role === 'user'
                        ? 'ml-6 bg-[var(--color-accent-purple)]/20 text-white'
                        : 'mr-6 border border-white/5 bg-white/5 text-white/90'
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between font-semibold text-white/50">
                      <span>{t.role === 'user' ? 'You' : character.displayName}</span>
                      <span className="font-normal">{t.timestamp}</span>
                    </div>
                    <p>{t.text}</p>
                  </div>
                ))
              )}
            </div>

            {/* Manual text backup form */}
            <form onSubmit={handleManualSubmit} className="mt-4 flex gap-2">
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Type a spoken response..."
                className="flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-[var(--color-accent-purple)]"
              />
              <button
                type="submit"
                className="rounded-xl bg-[var(--color-accent-purple)] px-3 py-2 text-xs font-medium text-white hover:opacity-90"
              >
                Send
              </button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ── Bottom Call Controls ── */}
      <footer className="relative z-10 flex flex-col items-center gap-4 p-6 sm:pb-10">
        <div className="flex items-center justify-center gap-5 sm:gap-7">
          {/* Start / Connect Button if Idle */}
          {state === 'idle' ? (
            <button
              type="button"
              onClick={startCall}
              className="flex items-center gap-3 rounded-full bg-gradient-to-r from-[var(--color-accent-purple)] to-[var(--color-accent-pink)] px-8 py-4 text-base font-semibold shadow-xl shadow-[var(--color-accent-purple)]/25 transition-transform hover:scale-105 active:scale-95"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              <span>Start Voice Conversation</span>
            </button>
          ) : (
            <>
              {/* Mute Microphone Button */}
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                className={cn(
                  'flex h-14 w-14 items-center justify-center rounded-full border transition-transform hover:scale-105 active:scale-95',
                  isMuted
                    ? 'border-amber-500/40 bg-amber-500/20 text-amber-300'
                    : 'border-white/10 bg-white/10 text-white hover:bg-white/20'
                )}
              >
                {isMuted ? (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="1" y1="1" x2="23" y2="23" />
                    <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" />
                    <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" />
                    <line x1="12" y1="19" x2="12" y2="23" />
                    <line x1="8" y1="23" x2="16" y2="23" />
                  </svg>
                ) : (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="23" />
                    <line x1="8" y1="23" x2="16" y2="23" />
                  </svg>
                )}
              </button>

              {/* Turn Completion / Push-to-Talk Button */}
              <button
                type="button"
                onClick={finishSpeechTurn}
                disabled={state !== 'listening'}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 text-white shadow-lg shadow-emerald-500/25 transition-transform hover:scale-105 active:scale-95 disabled:opacity-40"
                title="Tap when finished speaking"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </button>

              {/* Barge-in / Interrupt Button */}
              {state === 'speaking' && (
                <button
                  type="button"
                  onClick={interrupt}
                  aria-label="Interrupt AI speech"
                  className="flex h-14 w-14 items-center justify-center rounded-full border border-purple-500/40 bg-purple-500/20 text-purple-300 transition-transform hover:scale-105 active:scale-95"
                  title="Interrupt character speech"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="6" y="4" width="4" height="16" />
                    <rect x="14" y="4" width="4" height="16" />
                  </svg>
                </button>
              )}

              {/* End Call Button */}
              <button
                type="button"
                onClick={() => {
                  endCall();
                  onExit?.();
                }}
                aria-label="End call"
                className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg shadow-rose-600/30 transition-transform hover:scale-105 hover:bg-rose-500 active:scale-95"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91" />
                  <line x1="23" y1="1" x2="1" y2="23" />
                </svg>
              </button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
