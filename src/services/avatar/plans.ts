// =============================================================
// src/services/avatar/plans.ts
// Configurable video-chat allowances.
// All rows are created UNAPPROVED and INACTIVE. Nothing here is a
// finalized commercial plan and NO PRICES exist anywhere in this code.
// The values below are the PROPOSED packages from the product
// requirements, stored as data so they can be edited/approved later
// from the admin UI without a code change.
// =============================================================

import { prisma } from '@/lib/db';

export interface DefaultPlan {
  planKey: string;
  label: string;
  kind: 'monthly' | 'trial_once';
  allowanceMinutes: number;
}

export const PROPOSED_PLANS: DefaultPlan[] = [
  { planKey: 'trial_5min', label: '5-minute free trial', kind: 'trial_once', allowanceMinutes: 5 },
  { planKey: 'monthly_5h', label: '5 hours monthly', kind: 'monthly', allowanceMinutes: 5 * 60 },
  { planKey: 'monthly_7_5h', label: '7.5 hours monthly', kind: 'monthly', allowanceMinutes: 450 },
  { planKey: 'monthly_15h', label: '15 hours monthly', kind: 'monthly', allowanceMinutes: 15 * 60 },
  { planKey: 'monthly_30h', label: '30 hours monthly', kind: 'monthly', allowanceMinutes: 30 * 60 },
  { planKey: 'monthly_60h', label: '60 hours monthly', kind: 'monthly', allowanceMinutes: 60 * 60 },
  { planKey: 'monthly_120h', label: '120 hours monthly', kind: 'monthly', allowanceMinutes: 120 * 60 },
];

/** Insert any missing proposed plans as unapproved + inactive. Never overwrites admin edits. */
export async function ensureProposedPlans(): Promise<void> {
  const existing = await prisma.videoPlanSetting.findMany({ select: { planKey: true } });
  const existingKeys = new Set(existing.map((e) => e.planKey));
  const missing = PROPOSED_PLANS.filter((p) => !existingKeys.has(p.planKey));
  if (missing.length === 0) return;
  await prisma.videoPlanSetting.createMany({
    data: missing.map((p) => ({
      planKey: p.planKey,
      label: p.label,
      kind: p.kind,
      allowanceMinutes: p.allowanceMinutes,
      approved: false,
      active: false,
    })),
  });
}

export async function listPlans() {
  await ensureProposedPlans();
  return prisma.videoPlanSetting.findMany({ orderBy: [{ kind: 'desc' }, { allowanceMinutes: 'asc' }] });
}

export async function updatePlan(
  planKey: string,
  patch: { allowanceMinutes?: number; approved?: boolean; active?: boolean; label?: string }
) {
  return prisma.videoPlanSetting.update({ where: { planKey }, data: patch });
}
