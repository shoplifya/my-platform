import { Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthenticatedRequest, validateSchema, KafkaProducer, KAFKA_TOPICS, logger } from '@saas-platform/shared';
import {
  CreateSubscriptionDto,
  CancelSubscriptionDto,
} from '../../application/dtos/payment.dto';
import { StripeGateway } from '../../infrastructure/gateways/stripe.gateway';
import { ValidationError, NotFoundError, AppError } from '@saas-platform/shared/dist/middleware/error-handler';

export class SubscriptionController {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly kafkaProducer: KafkaProducer,
    private readonly stripeGateway: StripeGateway,
  ) {}

  /**
   * List available subscription plans
   */
  listPlans = async (_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const plans = await this.prisma.subscriptionPlan.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      });

      res.json({ success: true, data: plans });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Create a new subscription (subscribe to a plan)
   */
  createSubscription = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(CreateSubscriptionDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const userId = req.userId!;
      const { planId, paymentMethod } = validation.data!;

      // Check if tenant already has an active subscription
      const existing = await this.prisma.subscription.findUnique({
        where: { tenantId },
      });

      if (existing && existing.status === 'active') {
        throw new AppError('Tenant already has an active subscription', 409, 'SUBSCRIPTION_EXISTS');
      }

      // Get the plan
      const plan = await this.prisma.subscriptionPlan.findUnique({
        where: { id: planId },
      });

      if (!plan || !plan.isActive) {
        throw new NotFoundError('Subscription plan');
      }

      const now = new Date();
      const periodEnd = new Date();
      periodEnd.setMonth(periodEnd.getMonth() + (plan.interval === 'year' ? 12 : 1));

      let stripeSubscriptionId: string | undefined;
      let stripeCustomerId: string | undefined;

      // Create Stripe subscription if using Stripe
      if (paymentMethod === 'stripe' && plan.stripePriceId) {
        // Create or get Stripe customer
        stripeCustomerId = await this.stripeGateway.createCustomer(
          `${userId}@tenant.com`,
          tenantId,
          { tenantId, userId },
        );

        const stripeResult = await this.stripeGateway.createSubscription(
          stripeCustomerId,
          plan.stripePriceId,
          plan.trialDays,
        );

        stripeSubscriptionId = stripeResult.subscriptionId;
      }

      // Create subscription record
      const subscription = await this.prisma.subscription.upsert({
        where: { tenantId },
        create: {
          tenantId,
          planId,
          userId,
          status: plan.trialDays > 0 ? 'trialing' : 'active',
          stripeSubscriptionId,
          stripeCustomerId,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          trialEnd: plan.trialDays > 0
            ? new Date(now.getTime() + plan.trialDays * 24 * 60 * 60 * 1000)
            : null,
        },
        update: {
          planId,
          status: plan.trialDays > 0 ? 'trialing' : 'active',
          stripeSubscriptionId,
          stripeCustomerId,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        },
      });

      // Publish event
      await this.kafkaProducer.publish(
        KAFKA_TOPICS.SUBSCRIPTION_ACTIVATED,
        {
          tenantId,
          subscriptionId: subscription.id,
          plan: plan.slug,
          status: subscription.status,
          currentPeriodEnd: periodEnd.toISOString(),
          features: plan.features,
          limits: plan.limits,
        },
        tenantId,
        userId,
      );

      logger.info('Subscription created', {
        tenantId,
        plan: plan.slug,
        status: subscription.status,
      });

      res.status(201).json({
        success: true,
        data: {
          subscription,
          plan,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get current subscription
   */
  getCurrentSubscription = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;

      const subscription = await this.prisma.subscription.findUnique({
        where: { tenantId },
        include: { plan: true },
      });

      if (!subscription) {
        throw new NotFoundError('Subscription');
      }

      res.json({ success: true, data: subscription });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Cancel subscription
   */
  cancelSubscription = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(CancelSubscriptionDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const { cancelAtPeriodEnd } = validation.data!;

      const subscription = await this.prisma.subscription.findUnique({
        where: { tenantId },
      });

      if (!subscription) {
        throw new NotFoundError('Subscription');
      }

      // Cancel on Stripe
      if (subscription.stripeSubscriptionId) {
        await this.stripeGateway.cancelSubscription(
          subscription.stripeSubscriptionId,
          cancelAtPeriodEnd,
        );
      }

      // Update local record
      await this.prisma.subscription.update({
        where: { tenantId },
        data: {
          status: cancelAtPeriodEnd ? 'active' : 'cancelled',
          cancelAtPeriodEnd,
          cancelledAt: new Date(),
        },
      });

      // Publish event
      await this.kafkaProducer.publish(
        KAFKA_TOPICS.SUBSCRIPTION_CANCELLED,
        {
          tenantId,
          cancelAtPeriodEnd,
          cancelledAt: new Date().toISOString(),
        },
        tenantId,
        req.userId,
      );

      res.json({
        success: true,
        data: {
          message: cancelAtPeriodEnd
            ? 'Subscription will be cancelled at the end of the current period'
            : 'Subscription cancelled immediately',
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get payment history
   */
  getPaymentHistory = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;

      const [payments, total] = await Promise.all([
        this.prisma.payment.findMany({
          where: { tenantId },
          include: { invoice: true },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.payment.count({ where: { tenantId } }),
      ]);

      res.json({
        success: true,
        data: payments,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Stripe webhook handler
   */
  handleStripeWebhook = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const sig = req.headers['stripe-signature'] as string;
      const event = await this.stripeGateway.constructWebhookEvent(req.body, sig);

      logger.info('Stripe webhook received', { type: event.type });

      switch (event.type) {
        case 'invoice.payment_succeeded': {
          const invoice = event.data.object as { subscription?: string; amount_paid?: number; currency?: string };
          if (invoice.subscription) {
            await this.prisma.subscription.updateMany({
              where: { stripeSubscriptionId: invoice.subscription as string },
              data: { status: 'active' },
            });
          }
          break;
        }

        case 'invoice.payment_failed': {
          const failedInvoice = event.data.object as { subscription?: string };
          if (failedInvoice.subscription) {
            await this.prisma.subscription.updateMany({
              where: { stripeSubscriptionId: failedInvoice.subscription as string },
              data: { status: 'past_due' },
            });
          }
          break;
        }

        case 'customer.subscription.deleted': {
          const sub = event.data.object as { id: string };
          await this.prisma.subscription.updateMany({
            where: { stripeSubscriptionId: sub.id },
            data: { status: 'cancelled', cancelledAt: new Date() },
          });
          break;
        }

        default:
          logger.info('Unhandled Stripe event', { type: event.type });
      }

      res.json({ received: true });
    } catch (error) {
      next(error);
    }
  };
}
