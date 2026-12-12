// =============================================================
// src/services/ai/emotion.ts
// Emotion classification service.
// Provides rule-based detection (no AI call required) and
// utilities for structuring AI-parsed emotion responses.
// =============================================================

// ----- Types --------------------------------------------------

export type EmotionLabel =
  | 'happy'
  | 'sad'
  | 'excited'
  | 'frustrated'
  | 'curious'
  | 'confused'
  | 'calm'
  | 'neutral';

export type EmotionIntensity = 'low' | 'moderate' | 'high';

export interface EmotionAnalysis {
  /** Primary detected emotion */
  emotion: EmotionLabel;
  /** How strongly the emotion is expressed */
  intensity: EmotionIntensity;
  /** Short expression label, e.g. "smiling", "concerned", "enthusiastic" */
  expression: string;
  /** Avatar animation hint, e.g. "gentle head movement", "lean forward" */
  suggestedAction: string;
  /** Detection confidence in [0, 1] */
  confidence: number;
}

export interface EmotionMetadata {
  detected: EmotionAnalysis;
  avatarHints: {
    expression: string;
    /** Normalised intensity value in [0, 1] */
    intensity: number;
    suggestedMotion: string;
  };
}

// ----- Rule-based keyword sets --------------------------------

type KeywordMap = Partial<Record<EmotionLabel, string[]>>;

const POSITIVE_KEYWORDS: KeywordMap = {
  happy: [
    'happy', 'glad', 'great', 'wonderful', 'amazing', 'fantastic', 'love', 'loved',
    'joy', 'joyful', 'pleased', 'delighted', 'grateful', 'thankful', 'yay', 'hooray',
    'awesome', 'brilliant', 'perfect', 'lovely', 'sweet', 'nice', 'good', 'terrific',
  ],
  excited: [
    'excited', 'can\'t wait', 'can\'t stop', 'omg', 'oh my god', 'woo', 'woohoo',
    'thrilled', 'pumped', 'hyped', 'stoked', 'ecstatic', 'exhilarated', 'wow',
    'incredible', 'unbelievable', 'mind-blowing', 'epic', 'lit', 'fire',
  ],
  curious: [
    'curious', 'wonder', 'wondering', 'how does', 'how do', 'why does', 'why do',
    'what is', 'what are', 'tell me', 'explain', 'really?', 'seriously?', 'interesting',
    'intrigued', 'fascinated', 'want to know', 'could you', 'can you tell',
  ],
  calm: [
    'calm', 'relaxed', 'peaceful', 'chill', 'at ease', 'serene', 'tranquil',
    'fine', 'okay', 'ok', 'alright', 'doing well', 'not bad', 'settled',
  ],
};

const NEGATIVE_KEYWORDS: KeywordMap = {
  sad: [
    'sad', 'unhappy', 'depressed', 'miserable', 'heartbroken', 'crying', 'cry',
    'tears', 'miss', 'missing', 'lonely', 'alone', 'lost', 'hopeless', 'grief',
    'grieving', 'down', 'blue', 'upset', 'disappointed', 'hurt', 'pain',
    'suffering', 'broken', 'empty', 'numb',
  ],
  frustrated: [
    'frustrated', 'annoyed', 'irritated', 'angry', 'mad', 'furious', 'rage',
    'hate', 'ugh', 'argh', 'damn', 'crap', 'stupid', 'idiot', 'ridiculous',
    'unfair', 'sick of', 'fed up', 'done with', 'can\'t stand', 'worst',
    'terrible', 'horrible', 'awful', 'disgusting',
  ],
  confused: [
    'confused', 'confusing', 'don\'t understand', 'doesn\'t make sense', 'lost',
    'unclear', 'not sure', 'unsure', 'what?', 'huh?', 'pardon?', 'what do you mean',
    'i don\'t get', 'can you clarify', 'makes no sense', 'baffled', 'puzzled',
  ],
};

// Expression and action mappings per emotion + intensity
interface EmotionMeta {
  expression: string;
  suggestedAction: string;
}

const EMOTION_DEFAULTS: Record<EmotionLabel, EmotionMeta> = {
  happy: { expression: 'smiling', suggestedAction: 'gentle smile animation' },
  sad: { expression: 'downcast', suggestedAction: 'slow head dip, soften eyes' },
  excited: { expression: 'enthusiastic', suggestedAction: 'energetic bounce, wide eyes' },
  frustrated: { expression: 'tense', suggestedAction: 'slight frown, crossed arms' },
  curious: { expression: 'inquisitive', suggestedAction: 'head tilt, raised eyebrow' },
  confused: { expression: 'puzzled', suggestedAction: 'head tilt, brow furrow' },
  calm: { expression: 'serene', suggestedAction: 'relaxed posture, slow blink' },
  neutral: { expression: 'neutral', suggestedAction: 'idle breathing animation' },
};

// ----- Helpers ------------------------------------------------

/** Count how many times any keyword in the list appears (case-insensitive) */
function scoreKeywords(text: string, keywords: string[]): number {
  const lower = text.toLowerCase();
  return keywords.reduce((score, kw) => {
    // Count overlapping occurrences
    let idx = lower.indexOf(kw);
    while (idx !== -1) {
      score += 1;
      idx = lower.indexOf(kw, idx + 1);
    }
    return score;
  }, 0);
}

/** Count exclamation marks and question marks */
function countPunctuation(text: string): { exclamations: number; questions: number } {
  return {
    exclamations: (text.match(/!/g) ?? []).length,
    questions: (text.match(/\?/g) ?? []).length,
  };
}

/** Determine intensity from a raw numeric score and punctuation cues */
function deriveIntensity(score: number, boosters: number): EmotionIntensity {
  const total = score + boosters;
  if (total >= 3) return 'high';
  if (total >= 1) return 'moderate';
  return 'low';
}

/** Map 0-1 intensity string to a numeric value */
function intensityToNumber(i: EmotionIntensity): number {
  switch (i) {
    case 'high': return 0.9;
    case 'moderate': return 0.5;
    case 'low': return 0.2;
  }
}

// ----- Public API ---------------------------------------------

/**
 * Rule-based emotion detection — no AI call required.
 *
 * Uses keyword matching and punctuation analysis to classify the dominant
 * emotion in a piece of text. Falls back to 'neutral' when no signals are found.
 */
export function detectEmotionRuleBased(text: string): EmotionAnalysis {
  const { exclamations, questions } = countPunctuation(text);

  // Score every candidate emotion
  const scores: Partial<Record<EmotionLabel, number>> = {};

  for (const [emotion, keywords] of Object.entries({
    ...POSITIVE_KEYWORDS,
    ...NEGATIVE_KEYWORDS,
  }) as [EmotionLabel, string[]][]) {
    scores[emotion] = scoreKeywords(text, keywords);
  }

  // Exclamation marks boost excited and happy; question marks boost curious/confused
  if (exclamations > 0) {
    scores.excited = (scores.excited ?? 0) + exclamations;
    scores.happy = (scores.happy ?? 0) + Math.floor(exclamations / 2);
  }
  if (questions > 0) {
    scores.curious = (scores.curious ?? 0) + questions;
    scores.confused = (scores.confused ?? 0) + Math.floor(questions / 2);
  }

  // Find the top-scoring emotion
  let topEmotion: EmotionLabel = 'neutral';
  let topScore = 0;

  for (const [emotion, score] of Object.entries(scores) as [EmotionLabel, number][]) {
    if (score > topScore) {
      topScore = score;
      topEmotion = emotion;
    }
  }

  // Derive intensity
  const punctuationBoosters = topEmotion === 'excited' || topEmotion === 'happy'
    ? exclamations
    : topEmotion === 'curious' || topEmotion === 'confused'
      ? questions
      : 0;

  const intensity = deriveIntensity(topScore, punctuationBoosters);

  // Confidence: higher when score is unambiguous
  const totalScore = Object.values(scores).reduce((a, b) => a + (b ?? 0), 0);
  const confidence = totalScore > 0 ? Math.min(topScore / totalScore, 1) : 0.5;

  const meta = EMOTION_DEFAULTS[topEmotion];

  return {
    emotion: topEmotion,
    intensity,
    expression: meta.expression,
    suggestedAction: meta.suggestedAction,
    confidence: parseFloat(confidence.toFixed(2)),
  };
}

/**
 * Wraps an EmotionAnalysis into the richer EmotionMetadata shape
 * that includes avatar-layer hints.
 */
export function buildEmotionMetadata(emotion: EmotionAnalysis): EmotionMetadata {
  return {
    detected: emotion,
    avatarHints: {
      expression: emotion.expression,
      intensity: intensityToNumber(emotion.intensity),
      suggestedMotion: emotion.suggestedAction,
    },
  };
}

/**
 * Parses a raw AI response string into a typed EmotionAnalysis.
 *
 * The AI response is expected to be a JSON object (see generateEmotionAnalysisPrompt).
 * Falls back to rule-based detection on parse failure.
 */
export function parseEmotionResponse(aiResponse: string): EmotionAnalysis {
  const VALID_EMOTIONS: EmotionLabel[] = [
    'happy', 'sad', 'excited', 'frustrated', 'curious', 'confused', 'calm', 'neutral',
  ];
  const VALID_INTENSITIES: EmotionIntensity[] = ['low', 'moderate', 'high'];

  // Extract JSON block (the AI may add surrounding text despite instructions)
  const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    // Fallback: attempt rule-based on the raw string
    return detectEmotionRuleBased(aiResponse);
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;

    const emotion: EmotionLabel = VALID_EMOTIONS.includes(parsed.emotion as EmotionLabel)
      ? (parsed.emotion as EmotionLabel)
      : 'neutral';

    const intensity: EmotionIntensity = VALID_INTENSITIES.includes(parsed.intensity as EmotionIntensity)
      ? (parsed.intensity as EmotionIntensity)
      : 'moderate';

    const expression = typeof parsed.expression === 'string' && parsed.expression.trim()
      ? parsed.expression.trim()
      : EMOTION_DEFAULTS[emotion].expression;

    const suggestedAction =
      typeof parsed.suggestedAction === 'string' && parsed.suggestedAction.trim()
        ? parsed.suggestedAction.trim()
        : EMOTION_DEFAULTS[emotion].suggestedAction;

    const rawConf = typeof parsed.confidence === 'number' ? parsed.confidence : 0.5;
    const confidence = parseFloat(Math.min(Math.max(rawConf, 0), 1).toFixed(2));

    return { emotion, intensity, expression, suggestedAction, confidence };
  } catch {
    // JSON.parse failed — fall back to rule-based
    return detectEmotionRuleBased(aiResponse);
  }
}
