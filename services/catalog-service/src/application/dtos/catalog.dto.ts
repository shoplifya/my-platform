import { z } from 'zod';

export const CreateCategoryDto = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/),
  description: z.string().max(500).optional(),
  parentId: z.string().uuid().optional(),
  image: z.string().url().optional(),
  sortOrder: z.number().int().min(0).default(0),
});

export const UpdateCategoryDto = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  image: z.string().url().optional().nullable(),
  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export const CreateProductDto = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().min(1).max(200).regex(/^[a-z0-9-]+$/),
  description: z.string().optional(),
  shortDesc: z.string().max(300).optional(),
  sku: z.string().max(50).optional(),
  price: z.number().min(0),
  comparePrice: z.number().min(0).optional(),
  costPrice: z.number().min(0).optional(),
  currency: z.string().length(3).default('USD'),
  status: z.enum(['draft', 'active', 'archived']).default('draft'),
  productType: z.enum(['physical', 'digital', 'service', 'booking']).default('physical'),
  images: z.array(z.string().url()).default([]),
  tags: z.array(z.string()).default([]),
  categoryIds: z.array(z.string().uuid()).default([]),
  customFields: z.record(z.unknown()).default({}),
  seoTitle: z.string().max(100).optional(),
  seoDesc: z.string().max(200).optional(),
});

export const UpdateProductDto = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  shortDesc: z.string().max(300).optional(),
  sku: z.string().max(50).optional(),
  price: z.number().min(0).optional(),
  comparePrice: z.number().min(0).optional().nullable(),
  costPrice: z.number().min(0).optional().nullable(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
  images: z.array(z.string().url()).optional(),
  tags: z.array(z.string()).optional(),
  categoryIds: z.array(z.string().uuid()).optional(),
  customFields: z.record(z.unknown()).optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  seoTitle: z.string().max(100).optional(),
  seoDesc: z.string().max(200).optional(),
});

export const CreateFieldDefinitionDto = z.object({
  entityType: z.enum(['product', 'category', 'order']),
  fieldName: z.string().min(1).max(50).regex(/^[a-zA-Z][a-zA-Z0-9_]*$/),
  fieldLabel: z.string().min(1).max(100),
  fieldType: z.enum(['text', 'number', 'boolean', 'date', 'select', 'multi_select', 'rich_text', 'image', 'file']),
  isRequired: z.boolean().default(false),
  defaultValue: z.string().optional(),
  options: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
  validation: z.record(z.unknown()).optional(),
  sortOrder: z.number().int().min(0).default(0),
});

export const CreateOrderDto = z.object({
  customerEmail: z.string().email().optional(),
  customerName: z.string().max(200).optional(),
  items: z.array(z.object({
    productId: z.string().uuid(),
    variantId: z.string().uuid().optional(),
    quantity: z.number().int().min(1),
  })).min(1),
  shippingAddress: z.record(z.unknown()).optional(),
  billingAddress: z.record(z.unknown()).optional(),
  notes: z.string().max(500).optional(),
  customFields: z.record(z.unknown()).default({}),
});

export const ProductQueryDto = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['draft', 'active', 'archived']).optional(),
  categoryId: z.string().uuid().optional(),
  search: z.string().optional(),
  sortBy: z.enum(['name', 'price', 'createdAt', 'sortOrder']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  isFeatured: z.coerce.boolean().optional(),
});

export type CreateCategoryInput = z.infer<typeof CreateCategoryDto>;
export type UpdateCategoryInput = z.infer<typeof UpdateCategoryDto>;
export type CreateProductInput = z.infer<typeof CreateProductDto>;
export type UpdateProductInput = z.infer<typeof UpdateProductDto>;
export type CreateFieldDefinitionInput = z.infer<typeof CreateFieldDefinitionDto>;
export type CreateOrderInput = z.infer<typeof CreateOrderDto>;
export type ProductQueryInput = z.infer<typeof ProductQueryDto>;
