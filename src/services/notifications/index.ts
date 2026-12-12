// =============================================================
// src/services/notifications/index.ts
// Notification categories and the single gate every outgoing non-essential email must pass.
//   security, verification  -> always sent (account safety); not user-switchable
//   subscription, announcements, reminders -> only if the user opted in
// This application currently SENDS only the two mandatory categories (verification, reset / password-change
// notices). The optional categories are stored preferences; no feature sends them yet.
// =============================================================

import { prisma } from '@/lib/db';
import { isEmailConfigured } from '@/services/email';

export type NotificationCategory = 'security' | 'verification' | 'subscription' | 'announcements' | 'reminders';

export const CATEGORIES: { id: NotificationCategory; label: string; description: string; mandatory: boolean; sentByApp: boolean }[] = [
  { id: 'security', label: 'Account security', description: 'Password resets and password-change notices.', mandatory: true, sentByApp: true },
  { id: 'verification', label: 'Email verification', description: 'Links to verify your email address.', mandatory: true, sentByApp: true },
  { id: 'subscription', label: 'Subscription updates', description: 'Changes to your subscription or allowance.', mandatory: false, sentByApp: false },
  { id: 'announcements', label: 'Product announcements', description: 'New characters and features.', mandatory: false, sentByApp: false },
  { id: 'reminders', label: 'Optional reminders', description: 'Occasional nudges to come back and chat.', mandatory: false, sentByApp: false },
];

export async function getNotificationPreferences(userId: string) {
  const s = await prisma.accountSettings.findUnique({ where: { userId } });
  return {
    security: true,
    verification: true,
    subscription: s?.notifySubscription ?? true,
    announcements: s?.emailNotifications ?? true,
    reminders: s?.notifyReminders ?? false,
  };
}

/** True only when the category is allowed for this user AND email can actually be delivered. */
export async function shouldSendEmail(userId: string, category: NotificationCategory): Promise<boolean> {
  if (!isEmailConfigured()) return false;
  const def = CATEGORIES.find((c) => c.id === category);
  if (def?.mandatory) return true;
  return (await getNotificationPreferences(userId))[category];
}
