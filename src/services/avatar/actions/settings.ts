// =============================================================
// src/services/avatar/actions/settings.ts
// Admin switches for actions. A row can only DISABLE an action
// (globally with provider "*", or for one provider). Settings never
// grant a capability; the executor still checks the provider.
// =============================================================

import { prisma } from '@/lib/db';

export type IsDisabledFn = (actionId: string, provider: string) => boolean;

export async function loadIsDisabled(): Promise<IsDisabledFn> {
  const rows = await prisma.avatarActionSetting.findMany({ where: { enabled: false } });
  const off = new Set(rows.map((r) => `${r.actionId}|${r.provider}`));
  return (actionId, provider) => off.has(`${actionId}|*`) || off.has(`${actionId}|${provider}`);
}
