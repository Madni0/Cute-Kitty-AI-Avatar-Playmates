// =============================================================
// Characters API — GET /api/characters (database-backed)
// =============================================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { paginationSchema } from '@/lib/validations';
import { handleApiError } from '@/lib/api-helpers';
import { NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const params = paginationSchema.parse({
      page: searchParams.get('page') ?? 1,
      pageSize: searchParams.get('pageSize') ?? 20,
      search: searchParams.get('search') ?? undefined,
    });

    const where = params.search
      ? {
          OR: [
            { displayName: { contains: params.search, mode: 'insensitive' as const } },
            { description: { contains: params.search, mode: 'insensitive' as const } },
          ],
          status: { not: 'DISABLED' as const },
        }
      : { status: { not: 'DISABLED' as const } };

    const [characters, total] = await Promise.all([
      prisma.character.findMany({
        where,
        orderBy: { order: 'asc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: {
          personality: {
            select: { personality: true, greeting: true },
          },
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
