'use client';

import { useState, useRef, useCallback, useEffect } from 'react';

export type VoiceState = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'error';

export interface VoiceMessageItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  emotion?: {
    label: string;
    expression: string;
    suggestedAction: string;
  };
}

export interface UseVoiceConversationOptions {
  characterSlug: string;
  onTurnComplete?: (userText: string, aiText: string) => void;
  onError?: (error: string) => void;
}

export function useVoiceConversation({
  characterSlug,
  onTurnComplete,
  onError,
}: UseVoiceConversationOptions) {
  const [state, setState] = useState<VoiceState>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [currentEmotion, setCurrentEmotion] = useState<{
    label: string;
    expression: string;
    suggestedAction: string;
  }>({
    label: 'calm',
    expression: 'gentle smile',
    suggestedAction: 'relaxed posture',
  });
  const [transcripts, setTranscripts] = useState<VoiceMessageItem[]>([]);
  const [activeUserSpeech, setActiveUserSpeech] = useState<string>('');
  const [activeAISpeech, setActiveAISpeech] = useState<string>('');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [callDuration, setCallDuration] = useState(0);
  const [isDevMode, setIsDevMode] = useState(false);

  // Audio / Media references
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const waveformDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const callTimerRef = useRef<NodeJS.Timeout | null>(null);
  const turnCountRef = useRef(0);
  const isCallActiveRef = useRef(false);

  // Waveform visualization data array
  const [waveformLevels, setWaveformLevels] = useState<number[]>([0, 0, 0, 0, 0]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopAllMedia();
      if (callTimerRef.current) clearInterval(callTimerRef.current);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  const stopAllMedia = useCallback(() => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current.src = '';
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      try {
        audioContextRef.current.close();
      } catch {
        // Ignore
      }
      audioContextRef.current = null;
    }
  }, []);

  // Update waveform animation loop
  const updateWaveform = useCallback(() => {
    if (!analyserRef.current) return;

    if (!waveformDataRef.current) {
      waveformDataRef.current = new Uint8Array(analyserRef.current.frequencyBinCount);
    }

    analyserRef.current.getByteFrequencyData(waveformDataRef.current);

    // Compute normalized average buckets (5 visualizer bars)
    const data = waveformDataRef.current;
    const bucketSize = Math.floor(data.length / 5);
    const levels = [0, 0, 0, 0, 0];

    for (let i = 0; i < 5; i++) {
      let sum = 0;
      for (let j = 0; j < bucketSize; j++) {
        sum += data[i * bucketSize + j];
      }
      levels[i] = Math.min(1.0, (sum / bucketSize) / 180);
    }

    setWaveformLevels(levels);

    if (isCallActiveRef.current) {
      animationFrameRef.current = requestAnimationFrame(updateWaveform);
    }
  }, []);

  // Stop character speech immediately (Barge-in / Interruption)
  const interrupt = useCallback(() => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current.currentTime = 0;
    }
    if (state === 'speaking') {
      setState('listening');
      startListening();
    }
  }, [state]);

  // Send turn payload to server
  const sendVoiceTurn = useCallback(
    async (audioBlob?: Blob, fallbackText?: string) => {
      if (!isCallActiveRef.current) return;

      setState('thinking');

      try {
        const formData = new FormData();
        formData.append('characterSlug', characterSlug);
        if (fallbackText) {
          formData.append('text', fallbackText);
        }
        if (audioBlob) {
          formData.append('audio', audioBlob, 'speech.webm');
        }

        const res = await fetch('/api/voice/chat', {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `HTTP error ${res.status}`);
        }

        const json = await res.json();
        const data = json.data;

        if (!data || !isCallActiveRef.current) return;

        turnCountRef.current += 1;
        setIsDevMode(Boolean(data.metrics?.isDev));

        if (data.emotion) {
          setCurrentEmotion(data.emotion);
        }

        // Add to transcript log
        const userMsg: VoiceMessageItem = {
          id: `u-${Date.now()}`,
          role: 'user',
          text: data.userTranscript,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        const aiMsg: VoiceMessageItem = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.aiResponseText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          emotion: data.emotion,
        };

        setActiveUserSpeech(data.userTranscript);
        setActiveAISpeech(data.aiResponseText);
        setTranscripts((prev) => [...prev, userMsg, aiMsg]);

        onTurnComplete?.(data.userTranscript, data.aiResponseText);

        // Play received synthesized audio
        if (data.audioBase64) {
          setState('speaking');
          const audioUrl = `data:${data.audioMimeType || 'audio/mpeg'};base64,${data.audioBase64}`;

          if (!audioElementRef.current) {
            audioElementRef.current = new Audio();
          }

          audioElementRef.current.src = audioUrl;

          audioElementRef.current.onended = () => {
            if (isCallActiveRef.current) {
              setState('listening');
              startListening();
            }
          };

          audioElementRef.current.onerror = () => {
            if (isCallActiveRef.current) {
              setState('listening');
              startListening();
            }
          };

          await audioElementRef.current.play().catch(() => {
            // Autoplay might be temporarily blocked; fall back to listening
            if (isCallActiveRef.current) {
              setState('listening');
              startListening();
            }
          });
        } else {
          // No audio returned, resume listening
          setState('listening');
          startListening();
        }
      } catch (err: any) {
        console.error('Voice turn processing error:', err);
        onError?.(err.message || 'Failed to process voice turn');
        setState('listening');
        startListening();
      }
    },
    [characterSlug, onTurnComplete, onError]
  );

  // Start microphone recording for a speech turn
  const startListening = useCallback(() => {
    if (!mediaStreamRef.current || !isCallActiveRef.current) return;

    audioChunksRef.current = [];

    try {
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';

      const recorder = new MediaRecorder(mediaStreamRef.current, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        if (!isCallActiveRef.current) return;
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        if (audioBlob.size > 500) {
          sendVoiceTurn(audioBlob);
        } else {
          // Too short, keep listening
          startListening();
        }
      };

      recorder.start(100);
      setState('listening');
    } catch (err) {
      console.error('Error starting media recorder:', err);
    }
  }, [sendVoiceTurn]);

  // Stop recording turn and send for processing
  const finishSpeechTurn = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  }, []);

  // Initiate Voice Call Session
  const startCall = useCallback(async () => {
    setState('connecting');
    isCallActiveRef.current = true;
    setCallDuration(0);

    try {
      // 1. Start Voice Session in backend
      const res = await fetch('/api/voice/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ characterSlug }),
      });

      if (!res.ok) {
        throw new Error('Failed to initialize voice session');
      }

      const json = await res.json();
      const currentSessionId = json.data?.id;
      setSessionId(currentSessionId);

      // 2. Request user microphone
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      mediaStreamRef.current = stream;

      // 3. Set up Web Audio visualizer
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioContextRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      analyserRef.current = analyser;

      // Start waveform animation
      updateWaveform();

      // Start call duration timer
      callTimerRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);

      // 4. Initial greeting turn
      sendVoiceTurn(undefined, "Hello! I'm here, ready to chat with you.");
    } catch (err: any) {
      console.error('Voice call initiation failed:', err);
      setState('error');
      isCallActiveRef.current = false;
      onError?.(err.message || 'Microphone access denied or connection failed');
      stopAllMedia();
    }
  }, [characterSlug, sendVoiceTurn, updateWaveform, stopAllMedia, onError]);

  // Terminate Voice Call
  const endCall = useCallback(async () => {
    isCallActiveRef.current = false;
    setState('idle');

    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
      callTimerRef.current = null;
    }

    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    stopAllMedia();

    // Notify backend
    if (sessionId) {
      try {
        await fetch('/api/voice/session', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            durationSeconds: callDuration,
            messageCount: turnCountRef.current,
          }),
        });
      } catch (err) {
        console.warn('Failed to record session end:', err);
      }
    }
  }, [sessionId, callDuration, stopAllMedia]);

  // Toggle Mute
  const toggleMute = useCallback(() => {
    if (!mediaStreamRef.current) return;
    const audioTrack = mediaStreamRef.current.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      setIsMuted(!audioTrack.enabled);
    }
  }, []);

  return {
    state,
    isMuted,
    currentEmotion,
    transcripts,
    activeUserSpeech,
    activeAISpeech,
    callDuration,
    waveformLevels,
    isDevMode,
    startCall,
    endCall,
    toggleMute,
    interrupt,
    finishSpeechTurn,
    sendManualSpeech: (text: string) => sendVoiceTurn(undefined, text),
  };
}
