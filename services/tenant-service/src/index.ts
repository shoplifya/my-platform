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
import { CreateTenantUseCase } from './application/use-cases/create-tenant.use-case';
import { ManageDomainUseCase } from './application/use-cases/manage-domain.use-case';
import { TenantController } from './presentation/controllers/tenant.controller';
import { DomainController } from './presentation/controllers/domain.controller';
import { createTenantRoutes } from './presentation/routes/tenant.routes';
import { UserRegisteredHandler } from './infrastructure/event-handlers/user-registered.handler';

async function bootstrap(): Promise<void> {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '10mb' }));
  app.use(requestLogger);
  app.use(rateLimitMiddleware({
    windowMs: 60000,
    maxRequests: 100,
    skipPaths: ['/health', '/ready'],
  }));

  // Health checks
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: config.serviceName });
  });

  // Initialize dependencies
  const prisma = new PrismaClient();
  const kafkaProducer = new KafkaProducer();

  // Use cases
  const createTenantUseCase = new CreateTenantUseCase(prisma, kafkaProducer);
  const manageDomainUseCase = new ManageDomainUseCase(prisma, kafkaProducer);

  // Controllers
  const tenantController = new TenantController(createTenantUseCase, prisma);
  const domainController = new DomainController(manageDomainUseCase);

  // Routes
  app.use('/api/tenants', createTenantRoutes(tenantController, domainController));

  // Error handler
  app.use(errorHandler);

  // Start Kafka consumer for event-driven flows
  const kafkaConsumer = new KafkaConsumer('tenant-service-group');
  const userRegisteredHandler = new UserRegisteredHandler(prisma, kafkaProducer);

  kafkaConsumer.on(KAFKA_TOPICS.USER_REGISTERED, async (envelope) => {
    await userRegisteredHandler.handle(envelope as any);
  });

  kafkaConsumer.on(KAFKA_TOPICS.SUBSCRIPTION_ACTIVATED, async (envelope) => {
    // Update tenant subscription reference
    const { tenantId, plan, status } = envelope.data as any;
    await prisma.subscriptionRef.update({
      where: { tenantId },
      data: { plan, status },
    });
    logger.info('Tenant subscription updated', { tenantId, plan, status });
  });

  await kafkaConsumer.subscribe([
    KAFKA_TOPICS.USER_REGISTERED,
    KAFKA_TOPICS.SUBSCRIPTION_ACTIVATED,
    KAFKA_TOPICS.SUBSCRIPTION_CANCELLED,
  ]);
  await kafkaConsumer.start();

  // Start server
  const server = app.listen(config.port, () => {
    logger.info(`${config.serviceName} running on port ${config.port}`);
  });

  // Graceful shutdown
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
  logger.error('Failed to start tenant-service', { error: error.message });
  process.exit(1);
});
