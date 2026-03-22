import { z } from 'zod';

export const CreateSubscriptionDto = z.object({
  planId: z.string().uuid(),
  paymentMethod: z.enum(['stripe', 'paypal']).default('stripe'),
  couponCode: z.string().optional(),
});

export const CancelSubscriptionDto = z.object({
  cancelAtPeriodEnd: z.boolean().default(true),
  reason: z.string().max(500).optional(),
});

export const UpgradeSubscriptionDto = z.object({
  newPlanId: z.string().uuid(),
  paymentMethod: z.enum(['stripe', 'paypal']).optional(),
});

export const ProcessPaymentDto = z.object({
  amount: z.number().positive(),
  currency: z.string().length(3).default('USD'),
  paymentMethod: z.enum(['stripe', 'paypal', 'local']),
  paymentType: z.enum(['subscription', 'theme_purchase', 'one_time']),
  description: z.string().max(500).optional(),
  metadata: z.record(z.unknown()).default({}),
});

export const ConfigureGatewayDto = z.object({
  gateway: z.enum(['stripe', 'paypal', 'local_yemen']),
  config: z.record(z.unknown()),
  credentials: z.record(z.unknown()),
  region: z.string().optional(),
});

export type CreateSubscriptionInput = z.infer<typeof CreateSubscriptionDto>;
export type CancelSubscriptionInput = z.infer<typeof CancelSubscriptionDto>;
export type UpgradeSubscriptionInput = z.infer<typeof UpgradeSubscriptionDto>;
export type ProcessPaymentInput = z.infer<typeof ProcessPaymentDto>;
export type ConfigureGatewayInput = z.infer<typeof ConfigureGatewayDto>;
