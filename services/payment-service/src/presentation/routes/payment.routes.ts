import { Router } from 'express';
import { SubscriptionController } from '../controllers/subscription.controller';
import { authMiddleware, requirePermission } from '@saas-platform/shared/dist/middleware/auth';
import { tenantIsolationMiddleware } from '@saas-platform/shared';

export function createPaymentRoutes(
  subscriptionController: SubscriptionController,
): Router {
  const router = Router();

  // Stripe webhook (no auth, uses signature verification)
  router.post('/webhooks/stripe', subscriptionController.handleStripeWebhook);

  // Public: list plans
  router.get('/plans', subscriptionController.listPlans);

  // Protected routes
  router.use(authMiddleware());
  router.use(tenantIsolationMiddleware({ skipPaths: [] }));

  // POST /api/payments/subscriptions - Create subscription
  router.post(
    '/subscriptions',
    requirePermission('payment:write'),
    subscriptionController.createSubscription,
  );

  // GET /api/payments/subscriptions/current - Get current subscription
  router.get(
    '/subscriptions/current',
    requirePermission('payment:read'),
    subscriptionController.getCurrentSubscription,
  );

  // POST /api/payments/subscriptions/cancel - Cancel subscription
  router.post(
    '/subscriptions/cancel',
    requirePermission('payment:write'),
    subscriptionController.cancelSubscription,
  );

  // GET /api/payments/history - Payment history
  router.get(
    '/history',
    requirePermission('payment:read'),
    subscriptionController.getPaymentHistory,
  );

  return router;
}
