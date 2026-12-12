// =============================================================
// Zod Validation Schemas — Shared input validation
// =============================================================

import { z } from 'zod';

// ----- Auth Schemas -----

export const registerSchema = z.object({
  displayName: z
    .string()
    .min(1, 'Display name is required')
    .max(50, 'Display name must be 50 characters or less')
    .trim(),
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Enter a valid email address')
    .max(255)
    .toLowerCase()
    .trim(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be 128 characters or less'),
  /** yyyy-mm-dd. Self-declared; see lib/age.ts. */
  birthDate: z.string().min(1, 'Date of birth is required'),
  acceptTerms: z.literal(true, { error: 'You must accept the terms to continue' }),
});

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Enter a valid email address')
    .toLowerCase()
    .trim(),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Enter a valid email address')
    .toLowerCase()
    .trim(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be 128 characters or less'),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(1, 'Token is required'),
});

// ----- User Schemas -----

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .min(1, 'Display name is required')
    .max(50, 'Display name must be 50 characters or less')
    .trim()
    .optional(),
  bio: z.string().max(500, 'Bio must be 500 characters or less').optional(),
  timezone: z
    .string()
    .max(64)
    .refine((tz) => {
      try {
        new Intl.DateTimeFormat('en-US', { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, 'Unknown time zone')
    .optional(),
  locale: z.string().regex(/^[a-z]{2,3}(-[A-Z]{2})?$/, 'Use a locale like en-US').optional(),
});

export const updateSettingsSchema = z.object({
  emailNotifications: z.boolean().optional(),
  voiceChatEnabled: z.boolean().optional(),
  memoryEnabled: z.boolean().optional(),
  soundEffects: z.boolean().optional(),
  notifySubscription: z.boolean().optional(),
  notifyReminders: z.boolean().optional(),
  theme: z.enum(['dark', 'light']).optional(),
});

// ----- Character Schemas -----

export const updateCharacterSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  description: z.string().min(1).max(500).optional(),
  personality: z.string().max(2000).optional(),
  status: z.enum(['AVAILABLE', 'COMING_SOON', 'PREMIUM', 'DISABLED']).optional(),
  tags: z.array(z.string().max(50)).max(10).optional(),
  behaviorInstructions: z.string().max(5000).optional(),
  voiceConfig: z.record(z.string(), z.unknown()).optional(),
  aiConfig: z.record(z.string(), z.unknown()).optional(),
});

// ----- Pagination Schema -----

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(100).optional(),
  sortBy: z.string().max(50).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
export type UpdateCharacterInput = z.infer<typeof updateCharacterSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;


// ----- Media Upload Schemas -----

export const mediaUploadSchema = z.object({
  type: z.enum(['image', 'video', 'audio']),
  isPrimary: z.boolean().optional().default(false),
});

export const mediaUpdateSchema = z.object({
  isPrimary: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
});

export type MediaUploadInput = z.infer<typeof mediaUploadSchema>;
export type MediaUpdateInput = z.infer<typeof mediaUpdateSchema>;
