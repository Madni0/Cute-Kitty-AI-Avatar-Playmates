import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getCharacterBySlug, CHARACTER_SLUGS } from '@/config/characters';
import { AvatarVideoCallScreen } from '@/components/avatar/AvatarVideoCallScreen';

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
      title: 'Live Video Avatar | Cute Kitty',
    };
  }

  return {
    title: `Live Video Avatar with ${character.displayName} | Cute Kitty`,
    description: `Real-time digital human audiovisual conversation with ${character.displayName}.`,
  };
}

export default async function AvatarCallPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const character = getCharacterBySlug(slug);

  if (!character) {
    notFound();
  }

  return <AvatarVideoCallScreen character={character} />;
}
