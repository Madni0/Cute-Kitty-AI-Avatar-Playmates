// =============================================================
// Admin — Characters API — GET/PATCH /api/admin/characters
// =============================================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { paginationSchema, updateCharacterSchema } from '@/lib/validations';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    const params = paginationSchema.parse({
      page: searchParams.get('page') ?? 1,
      pageSize: searchParams.get('pageSize') ?? 50,
      search: searchParams.get('search') ?? undefined,
    });

    const where = params.search
      ? {
          OR: [
            { displayName: { contains: params.search, mode: 'insensitive' as const } },
            { slug: { contains: params.search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [characters, total] = await Promise.all([
      prisma.character.findMany({
        where,
        orderBy: { order: 'asc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: {
          personality: true,
          _count: { select: { conversations: true, media: true } },
        },
      }),
      prisma.character.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: characters,
      total,
      page: params.page,
      pageSize: params.pageSize,
      totalPages: Math.ceil(total / params.pageSize),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireAdmin();

    const body = await request.json();
    const { id, ...updateFields } = body;

    if (!id || typeof id !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Character ID is required' },
        { status: 400 }
      );
    }

    const data = updateCharacterSchema.parse(updateFields);

    // Handle personality separately
    const { personality, ...characterData } = data as Record<string, unknown> & { personality?: string };
    const prismaUpdateData: Record<string, unknown> = { ...characterData };

    if (personality !== undefined) {
      prismaUpdateData.personality = {
        upsert: {
          create: { personality },
          update: { personality },
        },
      };
    }

    const character = await prisma.character.update({
      where: { id },
      data: prismaUpdateData,
      include: { personality: true },
    });

    return successResponse(character, 'Character updated');
  } catch (err) {
    return handleApiError(err);
  }
}
