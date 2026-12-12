// =============================================================
// src/services/account/favorites.ts — favourites reuse the existing UserCharacterLibrary table.
// =============================================================

import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/api-error';

export interface FavoriteDTO {
  slug: string;
  name: string;
  description: string;
  image: string;
  status: string;
  available: boolean;
  addedAt: string;
}

const toDTO = (f: { addedAt: Date; character: { slug: string; displayName: string; description: string; status: string } }): FavoriteDTO => ({
  slug: f.character.slug,
  name: f.character.displayName,
  description: f.character.description,
  image: `/assets/characters/${f.character.slug}/profile.jpg`,
  status: f.character.status,
  available: f.character.status === 'AVAILABLE',
  addedAt: f.addedAt.toISOString(),
});

export async function listFavorites(userId: string): Promise<FavoriteDTO[]> {
  const rows = await prisma.userCharacterLibrary.findMany({
    where: { userId },
    orderBy: { addedAt: 'desc' },
    include: { character: { select: { slug: true, displayName: true, description: true, status: true } } },
  });
  return rows.map(toDTO);
}

export async function addFavorite(userId: string, slug: string): Promise<FavoriteDTO> {
  const character = await prisma.character.findUnique({ where: { slug }, select: { id: true } });
  if (!character) throw new ApiError('CHARACTER_NOT_FOUND', 'Character not found.', 404);
  try {
    const row = await prisma.userCharacterLibrary.create({
      data: { userId, characterId: character.id },
      include: { character: { select: { slug: true, displayName: true, description: true, status: true } } },
    });
    return toDTO(row);
  } catch (e) {
    // The (userId, characterId) unique constraint is the source of truth, so races cannot create duplicates.
    if ((e as { code?: string }).code === 'P2002') throw new ApiError('ALREADY_FAVORITE', 'This character is already in your favorites.', 409);
    throw e;
  }
}

export async function removeFavorite(userId: string, slug: string): Promise<void> {
  const res = await prisma.userCharacterLibrary.deleteMany({ where: { userId, character: { slug } } });
  if (res.count === 0) throw new ApiError('NOT_FAVORITE', 'This character is not in your favorites.', 404);
}
