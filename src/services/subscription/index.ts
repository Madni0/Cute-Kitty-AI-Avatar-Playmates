// =============================================================
// Subscription Service — Database-backed
// =============================================================

import { prisma } from '@/lib/db';
import type { Subscription, SubscriptionTier } from '@/generated/prisma/client';

export interface SubscriptionPlanInfo {
  tier: SubscriptionTier;
  name: string;
  description: string;
  features: string[];
  priceMonthly?: number;
  priceYearly?: number;
  isActive: boolean;
}

/**
 * Get available subscription plans.
 * Plan pricing should be configured via admin or environment.
 */
export async function getPlans(): Promise<SubscriptionPlanInfo[]> {
  return [
    {
      tier: 'FREE',
      name: 'Free',
      description: 'Get started with basic features',
      features: [
        'Access to selected characters',
        'Limited conversations per day',
        'Text chat only',
      ],
      isActive: true,
    },
    {
      tier: 'BASIC',
      name: 'Basic',
      description: 'Unlock more characters and features',
      features: [
        'Access to all standard characters',
        'Extended conversation limits',
        'Conversation history',
        'Character library',
      ],
      isActive: true,
    },
    {
      tier: 'PREMIUM',
      name: 'Premium',
      description: 'Full access with voice and video',
      features: [
        'Access to all characters including premium',
        'Unlimited conversations',
        'Voice chat',
        'Video interactions',
        'Long-term memory',
        'Priority support',
      ],
      isActive: true,
    },
    {
      tier: 'ULTIMATE',
      name: 'Ultimate',
      description: 'Everything plus custom characters',
      features: [
        'Everything in Premium',
        'Create custom characters',
        'Custom voice configuration',
        'API access',
        'Early access to new features',
      ],
      isActive: true,
    },
  ];
}

/**
 * Get a user's current subscription.
 */
export async function getUserSubscription(
  userId: string
): Promise<Subscription | null> {
  return prisma.subscription.findUnique({
    where: { userId },
  });
}
