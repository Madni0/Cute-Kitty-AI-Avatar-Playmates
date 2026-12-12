'use client';

// =============================================================
// useAvatarConversation
// Browser side of the live avatar. Uses the REAL provider SDK (simli-client).
//  - Microphone is requested only after the user explicitly clicks Start.
//  - The server mints a short-lived session token; no API key reaches the browser.
//  - Server heartbeats keep the session alive; usage is computed on the server.
//  - If anything is unavailable, the UI shows the real error. Nothing is simulated.
// =============================================================

import { useCallback, useEffect, useRef, useState } from 'react';

export type AvatarPhase =
  | 'idle'
  | 'connecting'
  | 'live'
  | 'reconnecting'
  | 'ended'
  | 'error';

export interface AvatarErrorInfo {
  code: string;
  message: string;
  /** Present for SESSION_ALREADY_ACTIVE so the UI can offer to replace it. */
  canReplace?: boolean;
}

export interface CaptionLine {
  id: string;
  role: 'user' | 'assistant' | 'action';
  text: string;
  /** For role === 'action': the outcome status (applied, unsupported_by_provider, ...). */
  status?: string;
}

export interface InteractionInfo {
  mode: string;
  mood?: string;
  paceLevel: number;
}

export interface ActionSupportItem {
  id: string;
  name: string;
  category: string;
  kind: string;
  status: 'available' | 'unsupported_by_provider' | 'disabled';
  reason?: string;
}

export interface ActionFeedItem {
  logId?: string;
  actionId: string;
  name: string;
  status: string;
  message: string;
}

type ClientCommand = { type: 'interrupt' } | { type: 'camera'; zoom: 'in' | 'out' | 'reset' };

interface ActionDTO extends ActionFeedItem {
  clientCommand?: ClientCommand;
}

interface SessionStart {
  sessionId: string;
  sessionToken: string;
  expiresAt: string;
  heartbeatIntervalSec: number;
  remainingSeconds: number;
  interaction?: InteractionInfo;
  actionSupport?: ActionSupportItem[];
  supportedModes?: string[];
}

interface SimliLike {
  on: (event: string, cb: (...args: never[]) => void) => void;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  sendAudioData: (data: Uint8Array) => void;
  ClearBuffer: () => void;
  setCamera: (camera: { zoom?: number } | null, options?: { lerpSeconds?: number }) => void;
}

const DEFAULT_INTERACTION: InteractionInfo = { mode: 'normal', paceLevel: 0 };
const CAMERA_ZOOM = { in: 1.4, out: 0.8 } as const;
/** setCamera returns nothing; a refusal arrives asynchronously as a "warning" event. */
const CAMERA_REFUSAL_WINDOW_MS = 2000;

const MAX_RECONNECT_ATTEMPTS = 3;
const PCM_CHUNK_BYTES = 6400; // 200 ms of 16 kHz mono PCM16

async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; json: T & { error?: string; code?: string; sessionId?: string } }> {
  const res = await fetch(url, init);
  const json = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string };
  return { ok: res.ok, status: res.status, json };
}

/** Decode provider-neutral audio (mp3/wav) and convert to 16 kHz mono PCM16 bytes. */
async function toPcm16k(base64: string): Promise<Uint8Array> {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const decodeCtx = new Ctx();
  try {
    const decoded = await decodeCtx.decodeAudioData(bytes.buffer.slice(0));
    const frames = Math.max(1, Math.ceil(decoded.duration * 16000));
    const offline = new OfflineAudioContext(1, frames, 16000);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination); // multi-channel is down-mixed to mono by the destination
    src.start();
    const rendered = await offline.startRendering();
    const f32 = rendered.getChannelData(0);
    const out = new Uint8Array(f32.length * 2);
    const view = new DataView(out.buffer);
    for (let i = 0; i < f32.length; i++) {
      const s = Math.max(-1, Math.min(1, f32[i]));
      view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return out;
  } finally {
    void decodeCtx.close();
  }
}

export function useAvatarConversation(characterSlug: string) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [phase, setPhase] = useState<AvatarPhase>('idle');
  const [error, setError] = useState<AvatarErrorInfo | null>(null);
  const [avatarSpeaking, setAvatarSpeaking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [outputMuted, setOutputMuted] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [captions, setCaptions] = useState<CaptionLine[]>([]);
  const [tone, setTone] = useState<string | null>(null);
  const [firstFrameMs, setFirstFrameMs] = useState<number | null>(null);
  const [interaction, setInteraction] = useState<InteractionInfo>(DEFAULT_INTERACTION);
  const [actionSupport, setActionSupport] = useState<ActionSupportItem[]>([]);
  const [supportedModes, setSupportedModes] = useState<string[]>([]);
  const [lastActions, setLastActions] = useState<ActionFeedItem[]>([]);
  const [commandBusy, setCommandBusy] = useState(false);

  const pendingCameraRef = useRef<{ logId: string; timer: ReturnType<typeof setTimeout> } | null>(null);

  const clientRef = useRef<SimliLike | null>(null);
  const sessionRef = useRef<SessionStart | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const hbTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tickTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const intentionalStopRef = useRef(false);
  const reconnectingRef = useRef(false);
  const startedAtRef = useRef(0);
  const connectStartRef = useRef(0);
  const phaseRef = useRef<AvatarPhase>('idle');

  const setPhaseBoth = useCallback((p: AvatarPhase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const clearTimers = useCallback(() => {
    if (hbTimerRef.current) clearInterval(hbTimerRef.current);
    if (tickTimerRef.current) clearInterval(tickTimerRef.current);
    hbTimerRef.current = null;
    tickTimerRef.current = null;
  }, []);

  const releaseMic = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        /* ignore */
      }
    }
    recorderRef.current = null;
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    setRecording(false);
  }, []);

  const stopClient = useCallback(async () => {
    const c = clientRef.current;
    clientRef.current = null;
    if (c) {
      try {
        await c.stop();
      } catch {
        /* ignore */
      }
    }
  }, []);

  const teardown = useCallback(
    async (finalPhase: AvatarPhase, err?: AvatarErrorInfo) => {
      intentionalStopRef.current = true;
      clearTimers();
      await stopClient();
      releaseMic();
      setAvatarSpeaking(false);
      setThinking(false);
      if (err) setError(err);
      setPhaseBoth(finalPhase);
    },
    [clearTimers, releaseMic, setPhaseBoth, stopClient]
  );

  const startHeartbeat = useCallback(
    (intervalSec: number) => {
      if (hbTimerRef.current) clearInterval(hbTimerRef.current);
      let misses = 0;
      hbTimerRef.current = setInterval(async () => {
        const s = sessionRef.current;
        if (!s) return;
        try {
          const r = await api<{ data?: { remainingSeconds: number } }>('/api/avatar/session/heartbeat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: s.sessionId }),
          });
          if (r.status === 410 || r.status === 404) {
            await teardown('ended', {
              code: r.json.code ?? 'SESSION_EXPIRED',
              message: r.json.error ?? 'Your session has ended.',
            });
            return;
          }
          if (r.ok && r.json.data) {
            misses = 0;
            setRemainingSeconds(r.json.data.remainingSeconds);
          } else {
            misses += 1;
          }
        } catch {
          misses += 1; // offline: keep trying; the server will close the session if we stay silent
        }
        void misses;
      }, intervalSec * 1000);
    },
    [teardown]
  );

  /** Tell the server what actually happened to a dispatched client command. */
  const reportAction = useCallback(async (logId: string, status: 'executed' | 'failed', error?: string) => {
    const s = sessionRef.current;
    if (!s) return;
    try {
      await api('/api/avatar/actions/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: s.sessionId, logId, status, error }),
      });
    } catch {
      /* reporting is best-effort; the server keeps the action as "dispatched" */
    }
  }, []);

  const connectProvider = useCallback(
    async (session: SessionStart) => {
      const sdk = await import('simli-client');
      if (!videoRef.current || !audioRef.current) {
        throw new Error('Video element is not ready.');
      }
      const client = new sdk.SimliClient(
        session.sessionToken,
        videoRef.current,
        audioRef.current,
        null,
        sdk.LogLevel.ERROR
      ) as unknown as SimliLike;

      let settled = false;
      await new Promise<void>((resolve, reject) => {
        client.on('start', (() => {
          settled = true;
          setFirstFrameMs(Date.now() - connectStartRef.current);
          resolve();
        }) as never);
        client.on('speaking', (() => setAvatarSpeaking(true)) as never);
        client.on('silent', (() => setAvatarSpeaking(false)) as never);
        // The provider refuses unsupported camera moves asynchronously, via a warning event.
        client.on('warning', ((msg: string) => {
          const p = pendingCameraRef.current;
          if (p) {
            clearTimeout(p.timer);
            pendingCameraRef.current = null;
            void reportAction(p.logId, 'failed', msg);
            setLastActions((prev) =>
              prev.map((a) => (a.logId === p.logId ? { ...a, status: 'failed', message: `The avatar provider refused the camera change: ${msg}` } : a))
            );
          }
        }) as never);
        client.on('startup_error', ((msg: string) => {
          if (!settled) reject(new Error(msg || 'The avatar provider could not start the session.'));
        }) as never);
        client.on('error', ((msg: string) => {
          if (!settled) reject(new Error(msg || 'The avatar provider reported an error.'));
          else void handleDisconnect(`Provider error: ${msg}`);
        }) as never);
        client.on('stop', (() => {
          if (settled && !intentionalStopRef.current) void handleDisconnect('The avatar connection closed.');
        }) as never);
        clientRef.current = client;
        client.start().catch(reject);
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const handleDisconnect = useCallback(
    async (reason: string) => {
      if (intentionalStopRef.current || reconnectingRef.current) return;
      const prev = sessionRef.current;
      if (!prev) return;
      reconnectingRef.current = true;
      setPhaseBoth('reconnecting');
      setAvatarSpeaking(false);
      await stopClient();

      for (let attempt = 1; attempt <= MAX_RECONNECT_ATTEMPTS; attempt++) {
        if (intentionalStopRef.current) break;
        await new Promise((r) => setTimeout(r, 1000 * 2 ** (attempt - 1)));
        try {
          const r = await api<{ data?: SessionStart }>('/api/avatar/session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ characterSlug, resumeSessionId: prev.sessionId }),
          });
          if (r.status === 410 || r.status === 402 || r.status === 404) {
            reconnectingRef.current = false;
            await teardown('ended', { code: r.json.code ?? 'SESSION_EXPIRED', message: r.json.error ?? 'Session is no longer active.' });
            return;
          }
          if (!r.ok || !r.json.data) continue;
          sessionRef.current = r.json.data;
          if (r.json.data.interaction) setInteraction(r.json.data.interaction);
          if (r.json.data.actionSupport) setActionSupport(r.json.data.actionSupport);
          connectStartRef.current = Date.now();
          await connectProvider(r.json.data);
          reconnectingRef.current = false;
          setPhaseBoth('live');
          return;
        } catch {
          await stopClient();
        }
      }
      reconnectingRef.current = false;
      if (!intentionalStopRef.current) {
        await teardown('error', {
          code: 'RECONNECT_FAILED',
          message: `Connection lost (${reason}) and could not be restored. You can start again.`,
        });
      }
    },
    [characterSlug, connectProvider, setPhaseBoth, stopClient, teardown]
  );

  const begin = useCallback(
    async (opts: { replaceExisting?: boolean } = {}) => {
      setError(null);
      setCaptions([]);
      setTone(null);
      setFirstFrameMs(null);
      intentionalStopRef.current = false;
      reconnectingRef.current = false;
      setPhaseBoth('connecting');
      connectStartRef.current = Date.now();

      try {
        // 1. Server first: it decides whether provider/avatar/allowance are OK. No mic prompt if it will fail.
        const r = await api<{ data?: SessionStart }>('/api/avatar/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ characterSlug, replaceExisting: opts.replaceExisting }),
        });
        if (!r.ok || !r.json.data) {
          if (r.status === 401) {
            setError({ code: 'UNAUTHENTICATED', message: 'Please sign in to start a live session.' });
          } else {
            setError({
              code: r.json.code ?? 'UNKNOWN',
              message: r.json.error ?? 'Could not start the session.',
              canReplace: r.json.code === 'SESSION_ALREADY_ACTIVE',
            });
          }
          setPhaseBoth('error');
          return;
        }
        const session = r.json.data;
        sessionRef.current = session;
        setRemainingSeconds(session.remainingSeconds);
        setInteraction(session.interaction ?? DEFAULT_INTERACTION);
        setActionSupport(session.actionSupport ?? []);
        setSupportedModes(session.supportedModes ?? []);
        setLastActions([]);

        // 2. Microphone — requested now, after the user clicked Start with the consent text visible.
        try {
          micStreamRef.current = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          });
        } catch {
          await api('/api/avatar/session/end', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: session.sessionId }),
          });
          await teardown('error', {
            code: 'MIC_DENIED',
            message: 'Microphone access was blocked. Allow it in your browser settings, or type your messages instead.',
          });
          return;
        }

        // 3. Provider connection (real SDK).
        await connectProvider(session);
        startedAtRef.current = Date.now();
        setElapsedSeconds(0);
        tickTimerRef.current = setInterval(
          () => setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000)),
          1000
        );
        startHeartbeat(session.heartbeatIntervalSec);
        setPhaseBoth('live');
      } catch (e) {
        await api('/api/avatar/session/end', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: sessionRef.current?.sessionId }),
        }).catch(() => undefined);
        await teardown('error', {
          code: 'PROVIDER_CONNECT_FAILED',
          message: e instanceof Error ? e.message : 'Could not connect to the avatar provider.',
        });
      }
    },
    [characterSlug, connectProvider, setPhaseBoth, startHeartbeat, teardown]
  );

  const end = useCallback(async () => {
    const s = sessionRef.current;
    await teardown('ended');
    if (s) {
      await api('/api/avatar/session/end', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: s.sessionId }),
      }).catch(() => undefined);
    }
    sessionRef.current = null;
  }, [teardown]);

  // ---------- speaking on the avatar ----------

  const speakOnAvatar = useCallback(async (audioBase64: string) => {
    const client = clientRef.current;
    if (!client) throw new Error('Avatar is not connected.');
    const pcm = await toPcm16k(audioBase64);
    for (let i = 0; i < pcm.length; i += PCM_CHUNK_BYTES) {
      client.sendAudioData(pcm.slice(i, Math.min(i + PCM_CHUNK_BYTES, pcm.length)));
    }
  }, []);

  const interrupt = useCallback(() => {
    clientRef.current?.ClearBuffer();
    setAvatarSpeaking(false);
  }, []);

  /**
   * Execute the browser-side part of validated server actions and show every outcome honestly.
   * The server never says "executed" for these; this function reports back what really happened.
   */
  const applyActions = useCallback(
    (actions: ActionDTO[]) => {
      if (!actions.length) return;
      setLastActions(actions.map(({ clientCommand: _c, ...rest }) => rest));
      setCaptions((prev) => [
        ...prev,
        ...actions.map((a, i) => ({
          id: `x${Date.now()}_${i}`,
          role: 'action' as const,
          text: a.message,
          status: a.status,
        })),
      ]);

      for (const a of actions) {
        const cmd = a.clientCommand;
        if (!cmd || a.status !== 'dispatched' || !a.logId) continue;
        const client = clientRef.current;
        if (!client) {
          void reportAction(a.logId, 'failed', 'Avatar not connected');
          continue;
        }
        try {
          if (cmd.type === 'interrupt') {
            client.ClearBuffer();
            setAvatarSpeaking(false);
            void reportAction(a.logId, 'executed');
          } else {
            if (pendingCameraRef.current) clearTimeout(pendingCameraRef.current.timer);
            client.setCamera(cmd.zoom === 'reset' ? null : { zoom: CAMERA_ZOOM[cmd.zoom] });
            const logId = a.logId;
            // "executed" here means: sent and NOT refused by the provider within the window.
            pendingCameraRef.current = {
              logId,
              timer: setTimeout(() => {
                if (pendingCameraRef.current?.logId === logId) {
                  pendingCameraRef.current = null;
                  void reportAction(logId, 'executed');
                }
              }, CAMERA_REFUSAL_WINDOW_MS),
            };
          }
        } catch (e) {
          void reportAction(a.logId, 'failed', e instanceof Error ? e.message : 'Client command failed');
          setLastActions((prev) => prev.map((x) => (x.logId === a.logId ? { ...x, status: 'failed', message: 'The avatar could not do that.' } : x)));
        }
      }
    },
    [reportAction]
  );

  const handleTurnResponse = useCallback(
    async (res: Awaited<ReturnType<typeof api>>) => {
      const json = res.json as {
        data?: {
          userTranscript?: string;
          aiResponseText: string;
          audioBase64: string;
          tone?: { label: string };
          actions?: ActionDTO[];
          interaction?: InteractionInfo;
          responseSkipped?: boolean;
        };
        error?: string;
        code?: string;
      };
      if (res.status === 410) {
        await teardown('ended', { code: json.code ?? 'SESSION_EXPIRED', message: json.error ?? 'Session ended.' });
        return;
      }
      if (!res.ok || !json.data) {
        setError({ code: json.code ?? 'TURN_FAILED', message: json.error ?? 'The character could not respond.' });
        return;
      }
      const d = json.data;
      if (d.interaction) setInteraction(d.interaction);

      setCaptions((prev) => [
        ...prev,
        ...(d.userTranscript ? [{ id: `u${Date.now()}`, role: 'user' as const, text: d.userTranscript }] : []),
        ...(d.aiResponseText ? [{ id: `a${Date.now()}`, role: 'assistant' as const, text: d.aiResponseText }] : []),
      ]);
      if (d.tone) setTone(d.tone.label);

      // Actions first (e.g. an interrupt must clear audio before any new audio is queued).
      applyActions(d.actions ?? []);

      if (d.responseSkipped || !d.audioBase64) return;
      await speakOnAvatar(d.audioBase64);
    },
    [applyActions, speakOnAvatar, teardown]
  );

  /** UI-initiated structured action (e.g. the mode selector). Validated by the server like spoken commands. */
  const runUiAction = useCallback(
    async (actionId: string, params: Record<string, unknown> = {}) => {
      const s = sessionRef.current;
      if (!s) return;
      setCommandBusy(true);
      try {
        const res = await api<{ data?: { outcomes: ActionDTO[]; state: { mode: string; mood?: string; paceLevel: number } } }>(
          '/api/avatar/actions/execute',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: s.sessionId, actionId, params }),
          }
        );
        if (res.status === 410) {
          await teardown('ended', { code: res.json.code ?? 'SESSION_EXPIRED', message: res.json.error ?? 'Session ended.' });
          return;
        }
        if (!res.ok || !res.json.data) {
          setError({ code: res.json.code ?? 'ACTION_FAILED', message: res.json.error ?? 'That action could not be run.' });
          return;
        }
        setInteraction({ mode: res.json.data.state.mode, mood: res.json.data.state.mood, paceLevel: res.json.data.state.paceLevel });
        applyActions(res.json.data.outcomes);
      } catch (e) {
        setError({ code: 'ACTION_FAILED', message: e instanceof Error ? e.message : 'That action could not be run.' });
      } finally {
        setCommandBusy(false);
      }
    },
    [applyActions, teardown]
  );

  const setMode = useCallback((mode: string) => runUiAction('mode.set', { mode }), [runUiAction]);

  const postTurn = useCallback(
    async (fields: Record<string, string | Blob>) => {
      const s = sessionRef.current;
      if (!s) return;
      setError(null);
      setThinking(true);
      try {
        const form = new FormData();
        form.append('sessionId', s.sessionId);
        for (const [k, v] of Object.entries(fields)) {
          if (v instanceof Blob) form.append(k, v, 'speech.webm');
          else form.append(k, v);
        }
        const res = await api('/api/avatar/turn', { method: 'POST', body: form });
        await handleTurnResponse(res);
      } catch (e) {
        setError({ code: 'TURN_FAILED', message: e instanceof Error ? e.message : 'Turn failed.' });
      } finally {
        setThinking(false);
      }
    },
    [handleTurnResponse]
  );

  const speakGreeting = useCallback(() => postTurn({ kind: 'greeting' }), [postTurn]);

  const sendText = useCallback((text: string) => postTurn({ text }), [postTurn]);

  // ---------- push-to-talk ----------

  const startRecording = useCallback(() => {
    const stream = micStreamRef.current;
    if (!stream || micMuted || recorderRef.current) return;
    // Barge-in: stop the avatar talking as soon as the user starts to speak.
    interrupt();
    chunksRef.current = [];
    const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
    const rec = new MediaRecorder(stream, { mimeType: mime });
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    rec.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mime });
      recorderRef.current = null;
      setRecording(false);
      if (blob.size > 800) void postTurn({ audio: blob });
    };
    rec.start(200);
    recorderRef.current = rec;
    setRecording(true);
  }, [interrupt, micMuted, postTurn]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === 'recording') recorderRef.current.stop();
  }, []);

  const toggleMic = useCallback(() => {
    const track = micStreamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMicMuted(!track.enabled);
    if (!track.enabled) stopRecording();
  }, [stopRecording]);

  const toggleOutput = useCallback(() => {
    if (!audioRef.current) return;
    audioRef.current.muted = !audioRef.current.muted;
    setOutputMuted(audioRef.current.muted);
  }, []);

  // ---------- abandonment safety ----------

  useEffect(() => {
    const onHide = () => {
      const s = sessionRef.current;
      if (s && !intentionalStopRef.current) {
        navigator.sendBeacon(
          '/api/avatar/session/end',
          new Blob([JSON.stringify({ sessionId: s.sessionId })], { type: 'application/json' })
        );
      }
    };
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      onHide();
      intentionalStopRef.current = true;
      clearTimers();
      void stopClient();
      releaseMic();
    };
  }, [clearTimers, releaseMic, stopClient]);

  return {
    videoRef,
    audioRef,
    phase,
    error,
    avatarSpeaking,
    recording,
    thinking,
    micMuted,
    outputMuted,
    remainingSeconds,
    elapsedSeconds,
    captions,
    tone,
    firstFrameMs,
    interaction,
    actionSupport,
    supportedModes,
    lastActions,
    commandBusy,
    setMode,
    runUiAction,
    begin,
    end,
    interrupt,
    speakGreeting,
    sendText,
    startRecording,
    stopRecording,
    toggleMic,
    toggleOutput,
  };
}
