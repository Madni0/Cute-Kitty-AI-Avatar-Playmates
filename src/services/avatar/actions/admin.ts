// =============================================================
// src/services/avatar/actions/admin.ts
// Admin overview + switches. Admin settings can only DISABLE actions.
// =============================================================

import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/api-error';
import { listProviders } from '../providers';
import { ACTION_DEFINITIONS, getActionDefinition } from './registry';
import { describeActionSupport } from './executor';
import type { AvatarProviderId } from '../types';

export async function getActionAdminOverview(now: Date = new Date()) {
  const since = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
  const [settings, usage, errors] = await Promise.all([
    prisma.avatarActionSetting.findMany(),
    prisma.avatarActionLog.groupBy({
      by: ['actionId', 'status'],
      where: { createdAt: { gte: since } },
      _count: { id: true },
    }),
    prisma.avatarActionLog.findMany({
      where: { status: { in: ['failed', 'rejected_invalid', 'rejected_safety'] }, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true, actionId: true, status: true, provider: true, message: true, error: true, createdAt: true },
    }),
  ]);

  const off = new Set(settings.filter((s) => !s.enabled).map((s) => `${s.actionId}|${s.provider}`));
  const providers = listProviders();

  const actions = ACTION_DEFINITIONS.map((def) => {
    const perProvider = providers.map((p) => {
      const support = describeActionSupport(p.capabilities, () => false).find((s) => s.id === def.id)!;
      const supportedByProvider = support.status === 'available';
      const disabled = off.has(`${def.id}|*`) || off.has(`${def.id}|${p.id}`);
      return {
        provider: p.id,
        providerLabel: p.label,
        providerImplemented: p.implemented,
        supportedByProvider,
        reason: supportedByProvider ? undefined : support.reason,
        disabledByAdmin: disabled,
        effective: supportedByProvider && !disabled,
      };
    });
    const counts: Record<string, number> = {};
    for (const u of usage) if (u.actionId === def.id) counts[u.status] = (counts[u.status] ?? 0) + u._count.id;
    return {
      id: def.id,
      name: def.name,
      description: def.description,
      category: def.category,
      kind: def.kind,
      requiredCapability: def.requiredCapability ?? null,
      params: def.params,
      globallyEnabled: !off.has(`${def.id}|*`),
      perProvider,
      usage30d: counts,
      usageTotal30d: Object.values(counts).reduce((a, b) => a + b, 0),
    };
  });

  return {
    actions,
    providers: providers.map((p) => ({ id: p.id, label: p.label, implemented: p.implemented, capabilities: p.capabilities })),
    errors: errors.map((e) => ({ ...e, createdAt: e.createdAt.toISOString() })),
  };
}

/**
 * Enable/disable an action globally ("*") or for one provider.
 * Re-enabling can never create support the provider lacks: it only removes an admin block.
 * Attempting to explicitly "enable" an unsupported action for a provider is refused so the UI cannot imply support.
 */
export async function setActionEnabled(actionId: string, provider: string, enabled: boolean) {
  const def = getActionDefinition(actionId);
  if (!def) throw new ApiError('VALIDATION_ERROR', 'Unknown action.', 400);

  if (provider !== '*') {
    const adapter = listProviders().find((p) => p.id === (provider as AvatarProviderId));
    if (!adapter) throw new ApiError('VALIDATION_ERROR', 'Unknown provider.', 400);
    if (enabled) {
      const support = describeActionSupport(adapter.capabilities, () => false).find((s) => s.id === def.id)!;
      if (support.status !== 'available') {
        throw new ApiError(
          'VALIDATION_ERROR',
          `${adapter.label} does not support "${def.name}"; it cannot be enabled for this provider. ${support.reason ?? ''}`.trim(),
          400
        );
      }
    }
  }

  return prisma.avatarActionSetting.upsert({
    where: { actionId_provider: { actionId, provider } },
    create: { actionId, provider, enabled },
    update: { enabled },
  });
}
