// =============================================================
// Public — Character Media API — GET /api/characters/[slug]/media
// =============================================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import {
  successResponse,
  errorResponse,
  handleApiError,
} from '@/lib/api-helpers';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;

    const character = await prisma.character.findUnique({
      where: { slug },
      select: { id: true, status: true },
    });

    if (!character || character.status === 'DISABLED') {
      return errorResponse('Character not found', 404);
    }

    const media = await prisma.characterMedia.findMany({
      where: { characterId: character.id },
      orderBy: [
        { type: 'asc' },
        { isPrimary: 'desc' },
        { order: 'asc' },
      ],
    });

    return successResponse(media);
  } catch (err) {
    return handleApiError(err);
  }
}
