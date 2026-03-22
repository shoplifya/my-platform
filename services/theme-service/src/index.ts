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
import { S3StorageClient } from './infrastructure/storage/s3-client';
import { ThemeController } from './presentation/controllers/theme.controller';
import { createThemeRoutes } from './presentation/routes/theme.routes';

async function bootstrap(): Promise<void> {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '10mb' }));
  app.use(requestLogger);
  app.use(rateLimitMiddleware({
    windowMs: 60000,
    maxRequests: 100,
    skipPaths: ['/health'],
  }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: config.serviceName });
  });

  const prisma = new PrismaClient();
  const kafkaProducer = new KafkaProducer();
  const s3Client = new S3StorageClient();

  const themeController = new ThemeController(prisma, kafkaProducer, s3Client);

  app.use('/api/themes', createThemeRoutes(themeController));
  app.use(errorHandler);

  // Kafka consumer: assign default theme when tenant is created
  const kafkaConsumer = new KafkaConsumer('theme-service-group');

  kafkaConsumer.on(KAFKA_TOPICS.TENANT_CREATED, async (envelope) => {
    const { tenantId, storeType } = envelope.data as { tenantId: string; storeType: string };

    logger.info('Assigning default theme for new tenant', { tenantId, storeType });

    // Find a default free theme for the store type
    const defaultTheme = await prisma.theme.findFirst({
      where: {
        isActive: true,
        isFree: true,
        supportedStoreTypes: { has: storeType },
      },
      orderBy: { downloads: 'desc' },
    });

    if (defaultTheme) {
      await prisma.themeInstallation.create({
        data: {
          tenantId,
          themeId: defaultTheme.id,
          isActive: true,
          customConfig: defaultTheme.defaultConfig,
          activatedAt: new Date(),
        },
      });

      await kafkaProducer.publish(
        KAFKA_TOPICS.THEME_APPLIED,
        { tenantId, themeId: defaultTheme.id, themeName: defaultTheme.name },
        tenantId,
      );

      logger.info('Default theme assigned', { tenantId, themeId: defaultTheme.id });
    }
  });

  // Handle payment completed for theme purchases
  kafkaConsumer.on(KAFKA_TOPICS.PAYMENT_COMPLETED, async (envelope) => {
    const data = envelope.data as { tenantId: string; themeId?: string; type?: string; userId?: string };

    if (data.type !== 'theme_purchase' || !data.themeId) return;

    const { tenantId, themeId } = data;

    await prisma.themePurchase.upsert({
      where: { tenantId_themeId: { tenantId, themeId } },
      create: {
        tenantId,
        themeId,
        userId: data.userId || envelope.userId || '',
        price: 0,
        status: 'completed',
      },
      update: { status: 'completed' },
    });

    await prisma.theme.update({
      where: { id: themeId },
      data: { downloads: { increment: 1 } },
    });

    logger.info('Theme purchase completed', { tenantId, themeId });
  });

  await kafkaConsumer.subscribe([
    KAFKA_TOPICS.TENANT_CREATED,
    KAFKA_TOPICS.PAYMENT_COMPLETED,
  ]);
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
  logger.error('Failed to start theme-service', { error: error.message });
  process.exit(1);
});
