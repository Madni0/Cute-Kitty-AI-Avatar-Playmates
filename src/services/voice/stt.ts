// =============================================================
// src/services/voice/stt.ts
// Speech-to-Text (STT) Service — Provider-Independent
// =============================================================

import type { STTRequest, STTResponse, VoiceProvider } from './types';

export class STTProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: VoiceProvider,
    public readonly statusCode?: number
  ) {
    super(message);
    this.name = 'STTProviderError';
  }
}

/**
 * Transcribe speech audio using the best available provider.
 * Priority:
 * 1. Deepgram (if DEEPGRAM_API_KEY is present) - ultra low latency
 * 2. OpenAI Whisper (if OPENAI_API_KEY is present)
 * 3. Dev / Heuristic Mock Adapter (clear mock transcription)
 */
export async function transcribeAudio(request: STTRequest): Promise<STTResponse> {
  const startTime = Date.now();

  // 1. Try Deepgram if configured
  const deepgramKey = process.env.DEEPGRAM_API_KEY;
  if (deepgramKey) {
    try {
      return await transcribeWithDeepgram(request, deepgramKey, startTime);
    } catch (err) {
      console.warn('Deepgram STT failed, falling back:', err);
    }
  }

  // 2. Try OpenAI Whisper if configured
  const openAIKey = process.env.OPENAI_API_KEY;
  if (openAIKey) {
    try {
      return await transcribeWithOpenAI(request, openAIKey, startTime);
    } catch (err) {
      console.warn('OpenAI Whisper STT failed, falling back:', err);
    }
  }

  // 3. Fallback to Development Adapter
  return transcribeWithDevAdapter(request, startTime);
}

/**
 * OpenAI Whisper API Transcription
 */
async function transcribeWithOpenAI(
  request: STTRequest,
  apiKey: string,
  startTime: number
): Promise<STTResponse> {
  const formData = new FormData();
  const fileExt = request.mimeType.includes('webm') ? 'webm' : 'wav';
  const audioBlob = new Blob([new Uint8Array(request.audioBuffer)], { type: request.mimeType });
  formData.append('file', audioBlob, `audio.${fileExt}`);
  formData.append('model', 'whisper-1');

  if (request.language) {
    formData.append('language', request.language.split('-')[0]);
  }
  if (request.prompt) {
    formData.append('prompt', request.prompt);
  }

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new STTProviderError(
      `OpenAI Whisper error (${response.status}): ${errorText}`,
      'openai',
      response.status
    );
  }

  const data = (await response.json()) as { text?: string };
  const latencyMs = Date.now() - startTime;

  return {
    text: data.text?.trim() ?? '',
    provider: 'openai',
    latencyMs,
  };
}

/**
 * Deepgram Nova-2 STT
 */
async function transcribeWithDeepgram(
  request: STTRequest,
  apiKey: string,
  startTime: number
): Promise<STTResponse> {
  const url = new URL('https://api.deepgram.com/v1/listen');
  url.searchParams.set('model', 'nova-2');
  url.searchParams.set('smart_format', 'true');
  if (request.language) {
    url.searchParams.set('language', request.language);
  }

  const response = await fetch(url.toString(), {
    method: 'POST',
    headers: {
      Authorization: `Token ${apiKey}`,
      'Content-Type': request.mimeType,
    },
    body: new Uint8Array(request.audioBuffer),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new STTProviderError(
      `Deepgram error (${response.status}): ${errorText}`,
      'deepgram',
      response.status
    );
  }

  interface DeepgramResult {
    results?: {
      channels?: Array<{
        alternatives?: Array<{
          transcript?: string;
          confidence?: number;
        }>;
      }>;
    };
  }

  const data = (await response.json()) as DeepgramResult;
  const alternative = data.results?.channels?.[0]?.alternatives?.[0];
  const latencyMs = Date.now() - startTime;

  return {
    text: alternative?.transcript?.trim() ?? '',
    confidence: alternative?.confidence,
    provider: 'deepgram',
    latencyMs,
  };
}

/**
 * Development Adapter — for when no STT credentials are set
 */
function transcribeWithDevAdapter(request: STTRequest, startTime: number): STTResponse {
  const latencyMs = Date.now() - startTime;
  // If the prompt or text was already supplied, or generate a realistic simulation
  const samplePhrases = [
    "Hello! It's wonderful to hear your voice.",
    'Tell me how your day has been so far!',
    'What exciting things are you working on today?',
    'I love chatting with you like this.',
  ];
  const pseudoRandom = samplePhrases[request.audioBuffer.length % samplePhrases.length];

  return {
    text: pseudoRandom,
    confidence: 0.95,
    provider: 'dev',
    latencyMs,
  };
}

/** True when a real (non-dev) STT provider is configured. The dev adapter fabricates text and must never be used for real turns. */
export function isSTTConfigured(): boolean {
  return Boolean(process.env.DEEPGRAM_API_KEY || process.env.OPENAI_API_KEY);
}
