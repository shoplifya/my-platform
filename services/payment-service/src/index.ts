import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { PrismaClient } from '@prisma/client';
import {
  KafkaProducer,
  KafkaConsumer,
  KAFKA_TOPICS,
  errorHandler,
  requestLogger,
  rateLimitMiddleware,
  logger,
} from '@saas-platform/shared';
import { config } from './config';
import { StripeGateway } from './infrastructure/gateways/stripe.gateway';
import { SubscriptionController } from './presentation/controllers/subscription.controller';
import { createPaymentRoutes } from './presentation/routes/payment.routes';

async function bootstrap(): Promise<void> {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: true, credentials: true }));

  // Raw body for Stripe webhooks
  app.use('/api/payments/webhooks/stripe', express.raw({ type: 'application/json' }));
  app.use(express.json({ limit: '10mb' }));
  app.use(requestLogger);
  app.use(rateLimitMiddleware({
    windowMs: 60000,
    maxRequests: 100,
    skipPaths: ['/health', '/api/payments/webhooks'],
  }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: config.serviceName });
  });

  const prisma = new PrismaClient();
  const kafkaProducer = new KafkaProducer();
  const stripeGateway = new StripeGateway();

  const subscriptionController = new SubscriptionController(prisma, kafkaProducer, stripeGateway);

  app.use('/api/payments', createPaymentRoutes(subscriptionController));
  app.use(errorHandler);

  // Kafka consumer: create subscription when tenant is created
  const kafkaConsumer = new KafkaConsumer('payment-service-group');

  kafkaConsumer.on(KAFKA_TOPICS.TENANT_CREATED, async (envelope) => {
    const { tenantId, ownerId } = envelope.data as { tenantId: string; ownerId: string };

    logger.info('Creating trial subscription for new tenant', { tenantId });

    // Find the free/trial plan
    let trialPlan = await prisma.subscriptionPlan.findFirst({
      where: { slug: 'trial', isActive: true },
    });

    if (!trialPlan) {
      // Create default trial plan if it doesn't exist
      trialPlan = await prisma.subscriptionPlan.create({
        data: {
          name: 'Free Trial',
          slug: 'trial',
          description: '14-day free trial with full features',
          price: 0,
          interval: 'month',
          trialDays: 14,
          features: {
            maxProducts: 50,
            maxEmployees: 3,
            customDomain: false,
            mobileApp: false,
            analytics: true,
            chat: true,
          },
          limits: {
            storage: '1GB',
            bandwidth: '10GB',
            apiCalls: 5000,
          },
          sortOrder: 0,
        },
      });
    }

    const now = new Date();
    const trialEnd = new Date(now.getTime() + trialPlan.trialDays * 24 * 60 * 60 * 1000);

    await prisma.subscription.create({
      data: {
        tenantId,
        planId: trialPlan.id,
        userId: ownerId,
        status: 'trialing',
        currentPeriodStart: now,
        currentPeriodEnd: trialEnd,
        trialEnd,
      },
    });

    // Publish subscription activated event
    await kafkaProducer.publish(
      KAFKA_TOPICS.SUBSCRIPTION_ACTIVATED,
      {
        tenantId,
        plan: trialPlan.slug,
        status: 'trialing',
        currentPeriodEnd: trialEnd.toISOString(),
        features: trialPlan.features,
        limits: trialPlan.limits,
      },
      tenantId,
      ownerId,
    );

    logger.info('Trial subscription created', { tenantId, trialEnd: trialEnd.toISOString() });
  });

  await kafkaConsumer.subscribe([KAFKA_TOPICS.TENANT_CREATED]);
  await kafkaConsumer.start();

  const server = app.listen(config.port, () => {
    logger.info(`${config.serviceName} running on port ${config.port}`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}. Shutting down...`);
    server.close(async () => {
      await kafkaProducer.disconnect();
      await kafkaConsumer.disconnect();
      await prisma.$disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 30000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((error) => {
  logger.error('Failed to start payment-service', { error: error.message });
  process.exit(1);
});
