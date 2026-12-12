// =============================================================
// Admin — Character Media Item API — PATCH/DELETE /api/admin/characters/[id]/media/[mediaId]
// =============================================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { mediaUpdateSchema } from '@/lib/validations';
import {
  successResponse,
  errorResponse,
  handleApiError,
} from '@/lib/api-helpers';
import { deleteFileLocal } from '@/services/storage';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; mediaId: string }> }
) {
  try {
    await requireAdmin();
    const { id, mediaId } = await params;

    const existing = await prisma.characterMedia.findUnique({
      where: { id: mediaId },
    });

    if (!existing || existing.characterId !== id) {
      return errorResponse('Media not found', 404);
    }

    const body = await request.json();
    const data = mediaUpdateSchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      if (data.isPrimary === true) {
        await tx.characterMedia.updateMany({
          where: {
            characterId: id,
            type: existing.type,
            id: { not: mediaId },
            isPrimary: true,
          },
          data: { isPrimary: false },
        });
      }

      const record = await tx.characterMedia.update({
        where: { id: mediaId },
        data,
      });

      if (data.isPrimary === true && existing.type === 'image') {
        await tx.character.update({
          where: { id },
          data: { referenceImage: record.url },
        });
      } else if (data.isPrimary === true && existing.type === 'video') {
        await tx.character.update({
          where: { id },
          data: { previewVideo: record.url },
        });
      }

      return record;
    });

    return successResponse(updated, 'Media updated');
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; mediaId: string }> }
) {
  try {
    await requireAdmin();
    const { id, mediaId } = await params;

    const existing = await prisma.characterMedia.findUnique({
      where: { id: mediaId },
    });

    if (!existing || existing.characterId !== id) {
      return errorResponse('Media not found', 404);
    }

    if (existing.url.startsWith('/uploads/')) {
      const relativePath = existing.url.slice('/uploads/'.length);
      await deleteFileLocal(relativePath);
    }

    await prisma.characterMedia.delete({
      where: { id: mediaId },
    });

    return successResponse({ id: mediaId }, 'Media deleted');
  } catch (err) {
    return handleApiError(err);
  }
}
