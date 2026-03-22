import { z } from 'zod';

export const CreateMobileAppDto = z.object({
  appName: z.string().min(2).max(50),
  bundleId: z.string().regex(/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/, 'Invalid bundle ID format (e.g., com.example.app)'),
  platform: z.enum(['ios', 'android', 'both']),
  branding: z.object({
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#4F46E5'),
    secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#10B981'),
    logo: z.string().url().optional(),
    splashScreen: z.string().url().optional(),
    icon: z.string().url().optional(),
  }).default({}),
  features: z.object({
    pushNotifications: z.boolean().default(true),
    chat: z.boolean().default(false),
    darkMode: z.boolean().default(true),
    offlineMode: z.boolean().default(false),
    biometricAuth: z.boolean().default(false),
    socialLogin: z.boolean().default(true),
  }).default({}),
  deepLinks: z.array(z.object({
    path: z.string(),
    screen: z.string(),
  })).default([]),
});

export const UpdateMobileAppDto = z.object({
  appName: z.string().min(2).max(50).optional(),
  branding: z.object({
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    logo: z.string().url().optional(),
    splashScreen: z.string().url().optional(),
    icon: z.string().url().optional(),
  }).optional(),
  features: z.record(z.boolean()).optional(),
  pushConfig: z.record(z.unknown()).optional(),
});

export const TriggerBuildDto = z.object({
  platform: z.enum(['ios', 'android']),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, 'Version must follow semver (e.g., 1.0.0)'),
  releaseNotes: z.string().max(1000).optional(),
});

export const SubmitToStoreDto = z.object({
  store: z.enum(['app_store', 'google_play']),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  reviewNotes: z.string().max(2000).optional(),
});

export type CreateMobileAppInput = z.infer<typeof CreateMobileAppDto>;
export type UpdateMobileAppInput = z.infer<typeof UpdateMobileAppDto>;
export type TriggerBuildInput = z.infer<typeof TriggerBuildDto>;
export type SubmitToStoreInput = z.infer<typeof SubmitToStoreDto>;
