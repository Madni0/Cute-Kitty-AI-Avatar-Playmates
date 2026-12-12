// =============================================================
// src/services/avatar/providers/unimplemented.ts
// HeyGen LiveAvatar, Tavus and D-ID are registered but NOT integrated:
// their endpoints were not verified against current official docs, so no
// request code exists. They honestly report PROVIDER_NOT_IMPLEMENTED and
// declare NO capabilities (nothing about them has been verified).
// =============================================================

import type { AvatarProviderId } from '../types';
import {
  ALL_PROVIDER_CAPABILITIES,
  AvatarProviderError,
  type AvatarProviderAdapter,
  type ConnectionTestResult,
  type ProviderCapabilityMap,
  type ProviderSessionCredentials,
} from './types';

function noCapabilities(label: string): ProviderCapabilityMap {
  const map = {} as ProviderCapabilityMap;
  for (const c of ALL_PROVIDER_CAPABILITIES) {
    map[c] = {
      supported: false,
      evidence: 'unverified_provider',
      note: `${label} is not implemented; no capability has been verified.`,
    };
  }
  return map;
}

export function makeUnimplementedAdapter(
  id: AvatarProviderId,
  label: string,
  requiredEnv: string[]
): AvatarProviderAdapter {
  const message = `${label} integration is not implemented. Its API has not been verified against current official documentation.`;
  return {
    id,
    label,
    implemented: false,
    capabilities: noCapabilities(label),
    requiredEnv,
    supportsServerTermination: false,
    supportsStatusQuery: false,
    isConfigured() {
      return false;
    },
    async createSession(): Promise<ProviderSessionCredentials> {
      throw new AvatarProviderError('PROVIDER_NOT_IMPLEMENTED', message, id, 501);
    },
    async testConnection(): Promise<ConnectionTestResult> {
      return { ok: false, code: 'PROVIDER_NOT_IMPLEMENTED', message };
    },
  };
}
