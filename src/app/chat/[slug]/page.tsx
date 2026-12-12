import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { isEmailVerificationEnforced } from '@/services/email';
import { getPersonalityBySlug } from '@/services/ai/personalities';
import { ChatClient } from './ChatClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = getPersonalityBySlug(slug);
  return { title: c ? `Chat with ${c.displayName}` : 'Chat' };
}

export default async function ChatPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ c?: string }> }) {
  const { slug } = await params;
  const { c: initialConversationId } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?redirect=/chat/${encodeURIComponent(slug)}`);

  const character = await prisma.character.findUnique({
    where: { slug },
    select: { slug: true, displayName: true, status: true },
  });
  if (!character) notFound();

  return (
    <ChatClient
      initialConversationId={/^[0-9a-f-]{36}$/i.test(initialConversationId ?? '') ? initialConversationId : undefined}
      character={{
        slug: character.slug,
        name: character.displayName,
        image: `/assets/characters/${character.slug}/profile.jpg`,
        disabled: character.status === 'DISABLED',
      }}
      user={{
        ageConfirmed: Boolean(user.ageVerifiedAt),
        needsEmailVerification: isEmailVerificationEnforced() && !user.emailVerified,
      }}
    />
  );
}
