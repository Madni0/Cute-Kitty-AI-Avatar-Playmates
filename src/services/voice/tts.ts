// =============================================================
// src/services/voice/tts.ts
// Text-to-Speech (TTS) Service — Provider-Independent & Emotion-Aware
// =============================================================

import type { TTSRequest, TTSResponse, VoiceProvider, CharacterVoiceProfile } from './types';

export class TTSProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: VoiceProvider,
    public readonly statusCode?: number
  ) {
    super(message);
    this.name = 'TTSProviderError';
  }
}

/**
 * Synthesize speech from text using the configured voice profile and emotion modulation.
 */
export async function synthesizeSpeech(request: TTSRequest): Promise<TTSResponse> {
  const startTime = Date.now();
  const profile = request.voiceProfile;

  // 1. Try ElevenLabs if configured & voice profile requests it
  const elevenLabsKey = process.env.ELEVENLABS_API_KEY;
  if (elevenLabsKey && profile.voiceId && profile.provider === 'elevenlabs') {
    try {
      return await synthesizeWithElevenLabs(request, elevenLabsKey, startTime);
    } catch (err) {
      console.warn('ElevenLabs TTS failed, attempting fallback:', err);
    }
  }

  // 2. Try Cartesia if configured
  const cartesiaKey = process.env.CARTESIA_API_KEY;
  if (cartesiaKey && profile.voiceId && profile.provider === 'cartesia') {
    try {
      return await synthesizeWithCartesia(request, cartesiaKey, startTime);
    } catch (err) {
      console.warn('Cartesia TTS failed, attempting fallback:', err);
    }
  }

  // 3. Try OpenAI Speech API if configured
  const openAIKey = process.env.OPENAI_API_KEY;
  if (openAIKey) {
    try {
      return await synthesizeWithOpenAI(request, openAIKey, startTime);
    } catch (err) {
      console.warn('OpenAI TTS failed, falling back to dev audio generator:', err);
    }
  }

  // 4. Fallback to clean Development Audio Synthesizer
  return synthesizeWithDevAdapter(request, startTime);
}

/**
 * Modulate voice settings based on emotional intelligence classification
 */
function applyEmotionToSettings(
  profile: CharacterVoiceProfile,
  emotion?: string
): { stability: number; similarityBoost: number; style: number; rate: number } {
  let stability = profile.stability;
  let similarityBoost = profile.similarityBoost;
  let style = profile.style ?? 0.2;
  let rate = profile.rate;

  if (!emotion) {
    return { stability, similarityBoost, style, rate };
  }

  switch (emotion.toLowerCase()) {
    case 'excited':
      stability = Math.max(0.4, stability - 0.15);
      style = Math.min(0.9, style + 0.3);
      rate = Math.min(1.2, rate * 1.08);
      break;
    case 'happy':
      stability = Math.max(0.5, stability - 0.1);
      style = Math.min(0.8, style + 0.2);
      rate = Math.min(1.15, rate * 1.04);
      break;
    case 'calm':
      stability = Math.min(0.9, stability + 0.15);
      style = Math.max(0.1, style - 0.1);
      rate = Math.max(0.88, rate * 0.94);
      break;
    case 'sad':
      stability = Math.min(0.85, stability + 0.1);
      style = Math.max(0.1, style - 0.1);
      rate = Math.max(0.85, rate * 0.9);
      break;
    case 'curious':
      style = Math.min(0.7, style + 0.15);
      rate = rate * 1.02;
      break;
    case 'playful':
      stability = Math.max(0.55, stability - 0.1);
      style = Math.min(0.85, style + 0.25);
      rate = Math.min(1.12, rate * 1.05);
      break;
  }

  return { stability, similarityBoost, style, rate };
}

/**
 * ElevenLabs Multilingual v2 / Turbo v2.5 Synthesis
 */
async function synthesizeWithElevenLabs(
  request: TTSRequest,
  apiKey: string,
  startTime: number
): Promise<TTSResponse> {
  const profile = request.voiceProfile;
  const modulated = applyEmotionToSettings(profile, request.emotion);
  const voiceId = profile.voiceId;

  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text: request.text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: {
        stability: modulated.stability,
        similarity_boost: modulated.similarityBoost,
        style: modulated.style,
        use_speaker_boost: true,
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new TTSProviderError(
      `ElevenLabs error (${response.status}): ${errorText}`,
      'elevenlabs',
      response.status
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  const audioBuffer = Buffer.from(arrayBuffer);
  const latencyMs = Date.now() - startTime;

  return {
    audioBuffer,
    mimeType: 'audio/mpeg',
    provider: 'elevenlabs',
    latencyMs,
    isDev: false,
  };
}

/**
 * OpenAI Speech API Synthesis (tts-1 / tts-1-hd)
 */
async function synthesizeWithOpenAI(
  request: TTSRequest,
  apiKey: string,
  startTime: number
): Promise<TTSResponse> {
  const profile = request.voiceProfile;
  const validOpenAIVoices = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'];
  const voice = validOpenAIVoices.includes(profile.fallbackVoiceId)
    ? profile.fallbackVoiceId
    : 'nova';

  const modulated = applyEmotionToSettings(profile, request.emotion);
  // OpenAI speed range is 0.25 to 4.0. The user's requested pace (if any) is applied here;
  // other TTS providers in this file do not apply it (see ttsHonorsRate).
  const speed = Math.max(0.5, Math.min(2.0, modulated.rate * (request.rateMultiplier ?? 1)));

  const response = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'tts-1',
      input: request.text,
      voice,
      response_format: 'mp3',
      speed,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new TTSProviderError(
      `OpenAI Speech error (${response.status}): ${errorText}`,
      'openai',
      response.status
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  const audioBuffer = Buffer.from(arrayBuffer);
  const latencyMs = Date.now() - startTime;

  return {
    audioBuffer,
    mimeType: 'audio/mpeg',
    provider: 'openai',
    latencyMs,
    isDev: false,
  };
}

/**
 * Cartesia Sonic Synthesis
 */
async function synthesizeWithCartesia(
  request: TTSRequest,
  apiKey: string,
  startTime: number
): Promise<TTSResponse> {
  const profile = request.voiceProfile;
  const response = await fetch('https://api.cartesia.ai/tts/bytes', {
    method: 'POST',
    headers: {
      'X-API-Key': apiKey,
      'Cartesia-Version': '2024-06-10',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model_id: 'sonic-english',
      transcript: request.text,
      voice: {
        mode: 'id',
        id: profile.voiceId,
      },
      output_format: {
        container: 'mp3',
        encoding: 'mp3',
        sample_rate: 44100,
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new TTSProviderError(
      `Cartesia error (${response.status}): ${errorText}`,
      'cartesia',
      response.status
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  const audioBuffer = Buffer.from(arrayBuffer);
  const latencyMs = Date.now() - startTime;

  return {
    audioBuffer,
    mimeType: 'audio/mpeg',
    provider: 'cartesia',
    latencyMs,
    isDev: false,
  };
}

/**
 * Development Audio Adapter
 * Generates a valid RIFF WAV audio buffer with gentle acoustic tones
 * so the frontend audio player and visualizer function seamlessly even without external API keys.
 */
function synthesizeWithDevAdapter(request: TTSRequest, startTime: number): TTSResponse {
  const sampleRate = 22050;
  // Estimate duration: ~15 chars per second of speech, min 1.5s, max 6s
  const durationSec = Math.max(1.5, Math.min(6.0, request.text.length / 15));
  const numSamples = Math.floor(sampleRate * durationSec);
  const blockAlign = 2; // 16-bit mono
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * blockAlign;

  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // fmt subchunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // subchunk size
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(16, 34); // 16-bit

  // data subchunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Generate a gentle harmonic vocal formant frequency (~440Hz base with 880Hz overtone)
  // modulated by amplitude envelope to simulate natural speech cadences
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    // Amplitude envelope with attack and release
    const envelope = Math.sin((Math.PI * i) / numSamples);
    // Voice-like formant simulation
    const carrier =
      0.6 * Math.sin(2 * Math.PI * 380 * t) +
      0.3 * Math.sin(2 * Math.PI * 760 * t) +
      0.1 * Math.sin(2 * Math.PI * 1140 * t);
    // Subtle vibrato
    const vibrato = 1 + 0.05 * Math.sin(2 * Math.PI * 5 * t);

    const sample = Math.floor(carrier * envelope * vibrato * 12000);
    buffer.writeInt16LE(Math.max(-32767, Math.min(32767, sample)), 44 + i * 2);
  }

  const latencyMs = Date.now() - startTime;

  return {
    audioBuffer: buffer,
    mimeType: 'audio/wav',
    durationSeconds: durationSec,
    provider: 'dev',
    latencyMs,
    isDev: true,
  };
}

/** Which real TTS provider would synthesize for this profile right now ('dev' = none configured). Mirrors synthesizeSpeech order. */
export function resolveTTSProvider(profile: CharacterVoiceProfile): 'elevenlabs' | 'cartesia' | 'openai' | 'dev' {
  if (process.env.ELEVENLABS_API_KEY && profile.voiceId && profile.provider === 'elevenlabs') return 'elevenlabs';
  if (process.env.CARTESIA_API_KEY && profile.voiceId && profile.provider === 'cartesia') return 'cartesia';
  if (process.env.OPENAI_API_KEY) return 'openai';
  return 'dev';
}

/** Only OpenAI TTS applies a pace multiplier in this codebase. Others are NOT claimed to. */
export function ttsHonorsRate(profile: CharacterVoiceProfile): boolean {
  return resolveTTSProvider(profile) === 'openai';
}

/** True when a real (non-dev) TTS provider can synthesize for this profile. */
export function isTTSConfigured(profile?: CharacterVoiceProfile): boolean {
  if (process.env.OPENAI_API_KEY) return true;
  if (!profile) return Boolean(process.env.ELEVENLABS_API_KEY || process.env.CARTESIA_API_KEY);
  if (process.env.ELEVENLABS_API_KEY && profile.voiceId && profile.provider === 'elevenlabs') return true;
  if (process.env.CARTESIA_API_KEY && profile.voiceId && profile.provider === 'cartesia') return true;
  return false;
}
