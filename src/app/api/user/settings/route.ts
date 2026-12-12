// =============================================================
// User API — GET/PATCH /api/user/settings
// =============================================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { updateSettingsSchema } from '@/lib/validations';
import { successResponse, handleApiError } from '@/lib/api-helpers';

export async function GET() {
  try {
    const sessionUser = await requireAuth();

    const settings = await prisma.accountSettings.findUnique({
      where: { userId: sessionUser.id },
    });

    if (!settings) {
      // Create default settings if they don't exist
      const defaultSettings = await prisma.accountSettings.create({
        data: { userId: sessionUser.id },
      });
      return successResponse(defaultSettings);
    }

    return successResponse(settings);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const sessionUser = await requireAuth();
    const body = await request.json();
    const data = updateSettingsSchema.parse(body);

    const settings = await prisma.accountSettings.upsert({
      where: { userId: sessionUser.id },
      create: { userId: sessionUser.id, ...data },
      update: data,
    });

    return successResponse(settings, 'Settings updated');
  } catch (err) {
    return handleApiError(err);
  }
}
