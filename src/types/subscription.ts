// =============================================================
// Subscription Types
// =============================================================

export type SubscriptionTier = 'free' | 'basic' | 'premium' | 'ultimate';

export interface SubscriptionPlan {
  id: string;
  tier: SubscriptionTier;
  name: string;
  description: string;
  features: string[];
  /** Price in cents — to be configured, not hardcoded */
  priceMonthly?: number;
  priceYearly?: number;
  isActive: boolean;
}

export interface UserSubscription {
  id: string;
  userId: string;
  planId: string;
  tier: SubscriptionTier;
  status: 'active' | 'cancelled' | 'expired' | 'past_due';
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
}
