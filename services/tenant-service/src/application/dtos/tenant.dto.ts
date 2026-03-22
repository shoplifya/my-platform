import { z } from 'zod';

export const CreateTenantDto = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().min(2).max(50).regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens'),
  description: z.string().max(500).optional(),
  storeType: z.enum(['restaurant', 'real_estate', 'ecommerce', 'hospital', 'school', 'booking']),
  currency: z.string().length(3).default('USD'),
  timezone: z.string().default('UTC'),
  language: z.string().default('en'),
  country: z.string().length(2).default('US'),
});

export const UpdateTenantDto = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional(),
  logo: z.string().url().optional(),
  settings: z.record(z.unknown()).optional(),
});

export const AddDomainDto = z.object({
  domain: z.string().min(3).max(255),
  type: z.enum(['subdomain', 'custom']).default('custom'),
});

export const UpdateAnalyticsDto = z.object({
  facebookPixelId: z.string().optional(),
  tiktokPixelId: z.string().optional(),
  googleAnalyticsId: z.string().optional(),
});

export const UpdateStoreConfigDto = z.object({
  currency: z.string().length(3).optional(),
  timezone: z.string().optional(),
  language: z.string().optional(),
  country: z.string().length(2).optional(),
  taxEnabled: z.boolean().optional(),
  taxRate: z.number().min(0).max(100).optional(),
  shippingConfig: z.record(z.unknown()).optional(),
  socialLinks: z.record(z.unknown()).optional(),
  contactInfo: z.record(z.unknown()).optional(),
  businessHours: z.record(z.unknown()).optional(),
  customConfig: z.record(z.unknown()).optional(),
});

export type CreateTenantInput = z.infer<typeof CreateTenantDto>;
export type UpdateTenantInput = z.infer<typeof UpdateTenantDto>;
export type AddDomainInput = z.infer<typeof AddDomainDto>;
export type UpdateAnalyticsInput = z.infer<typeof UpdateAnalyticsDto>;
export type UpdateStoreConfigInput = z.infer<typeof UpdateStoreConfigDto>;
