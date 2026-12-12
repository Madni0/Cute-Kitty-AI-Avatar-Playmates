// =============================================================
// Admin — Character Media API — GET/POST /api/admin/characters/[id]/media
// =============================================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { mediaUploadSchema } from '@/lib/validations';
import {
  successResponse,
  errorResponse,
  handleApiError,
} from '@/lib/api-helpers';
import {
  uploadFileLocal,
  sanitizeFilename,
  validateUpload,
  getMediaTypeFromMime,
  characterMediaPath,
} from '@/services/storage';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    const character = await prisma.character.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!character) {
      return errorResponse('Character not found', 404);
    }

    const media = await prisma.characterMedia.findMany({
      where: { characterId: id },
      orderBy: [{ type: 'asc' }, { order: 'asc' }],
    });

    return successResponse(media);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    const character = await prisma.character.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });

    if (!character) {
      return errorResponse('Character not found', 404);
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const isPrimaryRaw = formData.get('isPrimary');

    if (!file || !(file instanceof File)) {
      return errorResponse('File is required', 400);
    }

    const detectedType = getMediaTypeFromMime(file.type);
    if (!detectedType) {
      return errorResponse(
        `Unsupported file MIME type: ${file.type || 'unknown'}`,
        400
      );
    }

    const parsed = mediaUploadSchema.parse({
      type: detectedType,
      isPrimary: isPrimaryRaw === 'true' || isPrimaryRaw === '1',
    });

    const validation = validateUpload(file.type, file.size, parsed.type);
    if (!validation.valid) {
      return errorResponse(validation.error ?? 'Invalid file upload', 400);
    }

    const sanitized = sanitizeFilename(file.name);
    const relativePath = characterMediaPath(character.slug, sanitized);
    const buffer = new Uint8Array(await file.arrayBuffer());
    const url = await uploadFileLocal(buffer, relativePath, file.type);

    const media = await prisma.$transaction(async (tx) => {
      if (parsed.isPrimary) {
        await tx.characterMedia.updateMany({
          where: {
            characterId: id,
            type: parsed.type,
            isPrimary: true,
          },
          data: { isPrimary: false },
        });
      }

      const created = await tx.characterMedia.create({
        data: {
          characterId: id,
          type: parsed.type,
          url,
          filename: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          isPrimary: parsed.isPrimary,
        },
      });

      if (parsed.isPrimary && parsed.type === 'image') {
        await tx.character.update({
          where: { id },
          data: { referenceImage: url },
        });
      } else if (parsed.isPrimary && parsed.type === 'video') {
        await tx.character.update({
          where: { id },
          data: { previewVideo: url },
        });
      }

      return created;
    });

    return successResponse(media, 'Media uploaded', 201);
  } catch (err) {
    return handleApiError(err);
  }
}
