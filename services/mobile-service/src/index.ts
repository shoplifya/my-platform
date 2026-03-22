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
import { ExpoBuilder } from './infrastructure/builders/expo-builder';
import { MobileController } from './presentation/controllers/mobile.controller';
import { createMobileRoutes } from './presentation/routes/mobile.routes';

async function bootstrap(): Promise<void> {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '10mb' }));
  app.use(requestLogger);
  app.use(rateLimitMiddleware({
    windowMs: 60000,
    maxRequests: 50,
    skipPaths: ['/health'],
  }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: config.serviceName });
  });

  const prisma = new PrismaClient();
  const kafkaProducer = new KafkaProducer();
  const expoBuilder = new ExpoBuilder();

  const mobileController = new MobileController(prisma, kafkaProducer, expoBuilder);

  app.use('/api/mobile', createMobileRoutes(mobileController));
  app.use(errorHandler);

  // Kafka consumer: handle build completion events
  const kafkaConsumer = new KafkaConsumer('mobile-service-group');

  kafkaConsumer.on(KAFKA_TOPICS.MOBILE_BUILD_COMPLETED, async (envelope) => {
    const { buildId, appId, tenantId, artifactUrl } = envelope.data as {
      buildId: string;
      appId: string;
      tenantId: string;
      artifactUrl: string;
    };

    await prisma.appBuild.update({
      where: { id: buildId },
      data: {
        status: 'completed',
        artifactUrl,
        completedAt: new Date(),
      },
    });

    await prisma.mobileApp.update({
      where: { id: appId },
      data: { status: 'built' },
    });

    logger.info('Build completed', { buildId, appId, tenantId });
  });

  kafkaConsumer.on(KAFKA_TOPICS.MOBILE_BUILD_FAILED, async (envelope) => {
    const { buildId, appId, failReason } = envelope.data as {
      buildId: string;
      appId: string;
      failReason: string;
    };

    await prisma.appBuild.update({
      where: { id: buildId },
      data: {
        status: 'failed',
        failReason,
        failedAt: new Date(),
      },
    });

    await prisma.mobileApp.update({
      where: { id: appId },
      data: { status: 'failed' },
    });

    logger.error('Build failed', { buildId, appId, failReason });
  });

  await kafkaConsumer.subscribe([
    KAFKA_TOPICS.MOBILE_BUILD_COMPLETED,
    KAFKA_TOPICS.MOBILE_BUILD_FAILED,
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
  logger.error('Failed to start mobile-service', { error: error.message });
  process.exit(1);
});
