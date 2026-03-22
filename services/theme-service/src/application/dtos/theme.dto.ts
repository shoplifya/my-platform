import { z } from 'zod';

export const ListThemesQueryDto = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  category: z.string().optional(),
  search: z.string().optional(),
  isFree: z.coerce.boolean().optional(),
  storeType: z.string().optional(),
  sortBy: z.enum(['name', 'price', 'downloads', 'rating', 'createdAt']).default('downloads'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const PurchaseThemeDto = z.object({
  themeId: z.string().uuid(),
  paymentMethod: z.enum(['stripe', 'paypal']).default('stripe'),
});

export const ApplyThemeDto = z.object({
  themeId: z.string().uuid(),
});

export const CustomizeThemeDto = z.object({
  themeId: z.string().uuid(),
  customConfig: z.record(z.unknown()),
  customCss: z.string().optional(),
});

export type ListThemesQuery = z.infer<typeof ListThemesQueryDto>;
export type PurchaseThemeInput = z.infer<typeof PurchaseThemeDto>;
export type ApplyThemeInput = z.infer<typeof ApplyThemeDto>;
export type CustomizeThemeInput = z.infer<typeof CustomizeThemeDto>;
