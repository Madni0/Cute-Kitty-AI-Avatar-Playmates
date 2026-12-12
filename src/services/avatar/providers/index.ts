// =============================================================
// src/services/avatar/providers/index.ts
// Provider registry. To add a provider: implement AvatarProviderAdapter
// (server) + a browser connector, then register it here.
// =============================================================

import type { AvatarProviderId } from '../types';
import type { AvatarProviderAdapter } from './types';
import { simliAdapter } from './simli';
import { makeUnimplementedAdapter } from './unimplemented';

const REGISTRY: Record<AvatarProviderId, AvatarProviderAdapter> = {
  simli: simliAdapter,
  heygen: makeUnimplementedAdapter('heygen', 'HeyGen LiveAvatar', ['HEYGEN_API_KEY']),
  tavus: makeUnimplementedAdapter('tavus', 'Tavus', ['TAVUS_API_KEY']),
  did: makeUnimplementedAdapter('did', 'D-ID', ['DID_API_KEY']),
};

export function getProvider(id: string): AvatarProviderAdapter | null {
  return (REGISTRY as Record<string, AvatarProviderAdapter>)[id] ?? null;
}

export function listProviders(): AvatarProviderAdapter[] {
  return Object.values(REGISTRY);
}

/** Safe status for admin UI. Contains no secrets. */
export function getProviderStatuses() {
  return listProviders().map((p) => ({
    id: p.id,
    label: p.label,
    implemented: p.implemented,
    configured: p.isConfigured(),
    capabilities: p.capabilities,
    requiredEnv: p.requiredEnv,
    supportsServerTermination: p.supportsServerTermination,
    supportsStatusQuery: p.supportsStatusQuery,
  }));
}

export * from './types';
