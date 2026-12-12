// =============================================================
// Admin — Stats API — GET /api/admin/stats
// =============================================================

import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';

export async function GET() {
  try {
    await requireAdmin();

    const [
      totalUsers,
      totalCharacters,
      totalConversations,
      totalMessages,
      recentUsers,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.character.count(),
      prisma.conversation.count(),
      prisma.conversationMessage.count(),
      prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          email: true,
          displayName: true,
          role: true,
          createdAt: true,
        },
      }),
    ]);

    return successResponse({
      totalUsers,
      totalCharacters,
      totalConversations,
      totalMessages,
      recentUsers,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
