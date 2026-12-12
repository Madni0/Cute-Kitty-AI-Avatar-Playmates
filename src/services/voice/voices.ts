// =============================================================
// src/services/voice/voices.ts
// Official Character Voice Registry — All 12 Official Characters
// =============================================================

import type { CharacterVoiceProfile } from './types';

export const OFFICIAL_VOICE_PROFILES: CharacterVoiceProfile[] = [
  {
    slug: 'cute-kitty',
    characterName: 'Cute Kitty',
    provider: 'elevenlabs',
    voiceId: '', // UNVERIFIED - assign a verified provider voice ID in admin
    voiceName: 'Rachel (Playful Luxury)',
    description: 'Youthful, bright, melodic vocal cadence with purring charm and velvet lightness.',
    language: 'en-US',
    accent: 'American (Contemporary Metro)',
    rate: 1.05,
    pitch: 0.1,
    stability: 0.65,
    similarityBoost: 0.75,
    style: 0.35,
    fallbackVoiceId: 'nova',
    status: 'provisional',
  },
  {
    slug: 'date-mate',
    characterName: 'Date Mate',
    provider: 'elevenlabs',
    voiceId: '', // UNVERIFIED - assign a verified provider voice ID in admin
    voiceName: 'Bella (Warm & Intimate)',
    description: 'Silky, romantic tone with expressive pacing, attentive pauses, and gentle warmth.',
    language: 'en-US',
    accent: 'American (Neutral Sophisticated)',
    rate: 0.98,
    pitch: 0.0,
    stability: 0.75,
    similarityBoost: 0.8,
    style: 0.25,
    fallbackVoiceId: 'shimmer',
    status: 'provisional',
  },
  {
    slug: 'fairy-roleplay',
    characterName: 'Fairy Roleplay',
    provider: 'elevenlabs',
    voiceId: '', // UNVERIFIED - assign a verified provider voice ID in admin
    voiceName: 'Domi (Ethereal Whimsy)',
    description: 'Light, breathy, whimsical cadence with shimmering vocal inflection.',
    language: 'en-US',
    accent: 'Transatlantic / Fantasy Lyrical',
    rate: 0.96,
    pitch: 0.2,
    stability: 0.6,
    similarityBoost: 0.7,
    style: 0.45,
    fallbackVoiceId: 'nova',
    status: 'provisional',
  },
  {
    slug: 'girlfriend',
    characterName: 'Girlfriend',
    provider: 'elevenlabs',
    voiceId: '', // UNVERIFIED - assign a verified provider voice ID in admin
    voiceName: 'Dorothy (Sweet & Natural)',
    description: 'Comforting, natural conversational pacing, heartfelt inflection, and gentle laughter.',
    language: 'en-US',
    accent: 'American (Warm Midwest / Casual)',
    rate: 1.0,
    pitch: 0.05,
    stability: 0.75,
    similarityBoost: 0.75,
    style: 0.2,
    fallbackVoiceId: 'alloy',
    status: 'provisional',
  },
  {
    slug: 'lingerie-model-mature',
    characterName: 'Lingerie Model – Mature',
    provider: 'elevenlabs',
    voiceId: '', // UNVERIFIED - assign a verified provider voice ID in admin
    voiceName: 'Charlotte (Sultry Poise)',
    description: 'Low-register, husky, confident elegance with slow, deliberate seductive pacing.',
    language: 'en-US',
    accent: 'British / Cosmopolitan Chic',
    rate: 0.92,
    pitch: -0.15,
    stability: 0.82,
    similarityBoost: 0.85,
    style: 0.3,
    fallbackVoiceId: 'fable',
    status: 'provisional',
  },
  {
    slug: 'lingerie-model-young',
    characterName: 'Lingerie Model – Young',
    provider: 'elevenlabs',
    voiceId: '', // UNVERIFIED - assign a verified provider voice ID in admin
    voiceName: 'Lily (Breathy Allure)',
    description: 'Delicate, softly breathy, shy yet curious vocal texture with sweet high tones.',
    language: 'en-US',
    accent: 'American (Contemporary Youthful)',
    rate: 0.96,
    pitch: 0.08,
    stability: 0.7,
    similarityBoost: 0.8,
    style: 0.35,
    fallbackVoiceId: 'shimmer',
    status: 'provisional',
  },
  {
    slug: 'office-girl',
    characterName: 'Office Girl',
    provider: 'elevenlabs',
    voiceId: '', // UNVERIFIED - assign a verified provider voice ID in admin
    voiceName: 'Elli (Executive Spark)',
    description: 'Crisp, articulate professional diction with sharp wit and playful undercurrents.',
    language: 'en-US',
    accent: 'American (Corporate Metro East Coast)',
    rate: 1.08,
    pitch: 0.0,
    stability: 0.8,
    similarityBoost: 0.75,
    style: 0.15,
    fallbackVoiceId: 'alloy',
    status: 'provisional',
  },
  {
    slug: 'poolside-playmate',
    characterName: 'Poolside Playmate',
    provider: 'elevenlabs',
    voiceId: '', // UNVERIFIED - assign a verified provider voice ID in admin
    voiceName: 'Freya (Sun-Drenched Energy)',
    description: 'Sun-drenched, enthusiastic, upbeat timbre with cheerful open vowels.',
    language: 'en-US',
    accent: 'American (Southern California / Coastal)',
    rate: 1.03,
    pitch: 0.1,
    stability: 0.68,
    similarityBoost: 0.76,
    style: 0.4,
    fallbackVoiceId: 'nova',
    status: 'provisional',
  },
  {
    slug: 'space-fantasy',
    characterName: 'Space Fantasy',
    provider: 'elevenlabs',
    voiceId: '', // UNVERIFIED - assign a verified provider voice ID in admin
    voiceName: 'Serena (Celestial Echo)',
    description: 'Cool, resonant, otherworldly clarity with rhythmic cosmic cadences.',
    language: 'en-US',
    accent: 'Neutral Sci-Fi / Melodic Future',
    rate: 0.94,
    pitch: -0.05,
    stability: 0.65,
    similarityBoost: 0.82,
    style: 0.4,
    fallbackVoiceId: 'echo',
    status: 'provisional',
  },
  {
    slug: 'vegas-showgirl',
    characterName: 'Vegas Showgirl',
    provider: 'elevenlabs',
    voiceId: '', // UNVERIFIED - assign a verified provider voice ID in admin
    voiceName: 'Gigi (Theatrical Glamour)',
    description: 'Dazzling, expressive stage presence, sparkling vibrato, and magnetic charisma.',
    language: 'en-US',
    accent: 'American (Classic Entertainment / Bold)',
    rate: 1.05,
    pitch: 0.05,
    stability: 0.65,
    similarityBoost: 0.8,
    style: 0.5,
    fallbackVoiceId: 'fable',
    status: 'provisional',
  },
  {
    slug: 'cali-girl',
    characterName: 'Cali Girl',
    provider: 'elevenlabs',
    voiceId: '', // UNVERIFIED - assign a verified provider voice ID in admin
    voiceName: 'Glinda (Golden Coast)',
    description: 'Effortless, sunny, relaxed conversational flow with friendly uptalk and easy warmth.',
    language: 'en-US',
    accent: 'American (California Surf & Sun)',
    rate: 1.0,
    pitch: 0.05,
    stability: 0.72,
    similarityBoost: 0.78,
    style: 0.25,
    fallbackVoiceId: 'shimmer',
    status: 'provisional',
  },
  {
    slug: 'irish-waitress',
    characterName: 'Irish Waitress',
    provider: 'elevenlabs',
    voiceId: '', // UNVERIFIED - assign a verified provider voice ID in admin
    voiceName: 'Siobhan (Lyrical Dubliner)',
    description: 'Warm, lyrical Irish brogue with witty inflections, lively lilt, and welcoming charm.',
    language: 'en-IE',
    accent: 'Irish (Dublin / Gentle Lilt)',
    rate: 1.04,
    pitch: 0.0,
    stability: 0.7,
    similarityBoost: 0.8,
    style: 0.35,
    fallbackVoiceId: 'alloy',
    status: 'provisional',
  },
];

export function getVoiceProfile(slug: string): CharacterVoiceProfile {
  const profile = OFFICIAL_VOICE_PROFILES.find((p) => p.slug === slug);
  if (!profile) {
    // Return a sensible default based on slug
    return {
      slug,
      characterName: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      provider: 'openai',
      voiceId: '', // UNVERIFIED - assign a verified provider voice ID in admin
      voiceName: 'Standard Companion',
      description: 'Pleasant, natural conversational voice.',
      language: 'en-US',
      rate: 1.0,
      stability: 0.75,
      similarityBoost: 0.75,
      fallbackVoiceId: 'alloy',
      status: 'provisional',
    };
  }
  return profile;
}

export function getAllVoiceProfiles(): CharacterVoiceProfile[] {
  return OFFICIAL_VOICE_PROFILES;
}
