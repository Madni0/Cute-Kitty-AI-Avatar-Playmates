// GET/PATCH /api/user/notifications — notification preferences. Security + verification emails are mandatory.
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { isEmailConfigured } from '@/services/email';
import { CATEGORIES, getNotificationPreferences } from '@/services/notifications';

const patchSchema = z
  .object({ subscription: z.boolean(), announcements: z.boolean(), reminders: z.boolean() })
  .partial()
  .strict();

async function payload(userId: string) {
  return {
    preferences: await getNotificationPreferences(userId),
    categories: CATEGORIES,
    emailConfigured: isEmailConfigured(),
  };
}

export async function GET() {
  try {
    const user = await requireAuth();
    return successResponse(await payload(user.id));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`notif:${user.id}`, 30, 60_000);
    const p = patchSchema.parse(await readJson(request));
    const data = {
      ...(p.subscription !== undefined ? { notifySubscription: p.subscription } : {}),
      ...(p.announcements !== undefined ? { emailNotifications: p.announcements } : {}),
      ...(p.reminders !== undefined ? { notifyReminders: p.reminders } : {}),
    };
    await prisma.accountSettings.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
    return successResponse(await payload(user.id), 'Notification preferences saved');
  } catch (err) {
    return handleApiError(err);
  }
}
