// =============================================================
// User Types
// =============================================================

export type UserRole = 'user' | 'premium' | 'admin';

export interface User {
  id: string;
  email: string;
  displayName?: string;
  avatarUrl?: string;
  role: UserRole;
  subscriptionTier?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserSession {
  user: User;
  accessToken: string;
  expiresAt: string;
}
