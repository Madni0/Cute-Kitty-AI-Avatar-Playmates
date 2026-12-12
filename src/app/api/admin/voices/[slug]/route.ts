// =============================================================
// src/app/api/admin/voices/[slug]/route.ts
// Admin Voice Management — Update Character Voice Configuration
// =============================================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { successResponse, errorResponse, handleApiError } from '@/lib/api-helpers';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await requireAdmin();
    const { slug } = await params;
    const body = await request.json();

    const character = await prisma.character.findUnique({
      where: { slug },
    });

    if (!character) {
      return errorResponse(`Character "${slug}" not found`, 404);
    }

    const currentConfig = (character.voiceConfig as Record<string, any>) || {};
    const updatedConfig = {
      ...currentConfig,
      ...body,
      updatedAt: new Date().toISOString(),
    };

    const updated = await prisma.character.update({
      where: { slug },
      data: {
        voiceConfig: updatedConfig,
      },
    });

    return successResponse(
      { slug, voiceConfig: updated.voiceConfig },
      'Voice configuration updated successfully'
    );
  } catch (err) {
    return handleApiError(err);
  }
}
