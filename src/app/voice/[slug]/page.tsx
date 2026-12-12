import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getCharacterBySlug, CHARACTER_SLUGS } from '@/config/characters';
import { VoiceCallScreen } from '@/components/voice/VoiceCallScreen';

export function generateStaticParams() {
  return CHARACTER_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const character = getCharacterBySlug(slug);

  if (!character) {
    return {
      title: 'Voice Call | Cute Kitty',
    };
  }

  return {
    title: `Voice Call with ${character.displayName} | Cute Kitty`,
    description: `Real-time neural voice conversation with ${character.displayName}.`,
  };
}

export default async function VoiceCallPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const character = getCharacterBySlug(slug);

  if (!character) {
    notFound();
  }

  return <VoiceCallScreen character={character} />;
}
