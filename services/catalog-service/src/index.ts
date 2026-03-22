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
import { ProductController } from './presentation/controllers/product.controller';
import { CategoryController } from './presentation/controllers/category.controller';
import { FieldDefinitionController } from './presentation/controllers/field-definition.controller';
import { createCatalogRoutes } from './presentation/routes/catalog.routes';
import { STORE_TYPE_DEFAULTS } from './seed/store-type-defaults';

async function bootstrap(): Promise<void> {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '10mb' }));
  app.use(requestLogger);
  app.use(rateLimitMiddleware({
    windowMs: 60000,
    maxRequests: 200,
    skipPaths: ['/health'],
  }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: config.serviceName });
  });

  const prisma = new PrismaClient();
  const kafkaProducer = new KafkaProducer();

  // Controllers
  const productController = new ProductController(prisma, kafkaProducer);
  const categoryController = new CategoryController(prisma);
  const fieldDefinitionController = new FieldDefinitionController(prisma);

  // Routes
  app.use('/api/catalog', createCatalogRoutes(productController, categoryController, fieldDefinitionController));

  app.use(errorHandler);

  // Kafka consumer: seed catalog when tenant is created
  const kafkaConsumer = new KafkaConsumer('catalog-service-group');

  kafkaConsumer.on(KAFKA_TOPICS.TENANT_CREATED, async (envelope) => {
    const { tenantId, storeType } = envelope.data as { tenantId: string; storeType: string };

    logger.info('Seeding catalog for new tenant', { tenantId, storeType });

    const defaults = STORE_TYPE_DEFAULTS[storeType];
    if (!defaults) return;

    // Seed default categories
    for (let i = 0; i < defaults.categories.length; i++) {
      const categoryName = defaults.categories[i];
      const slug = categoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      await prisma.category.create({
        data: {
          tenantId,
          name: categoryName,
          slug,
          sortOrder: i,
          isActive: true,
        },
      });
    }

    // Seed default field definitions
    for (const field of defaults.fields) {
      await prisma.fieldDefinition.create({
        data: {
          tenantId,
          storeType,
          entityType: 'product',
          fieldName: field.fieldName,
          fieldLabel: field.fieldLabel,
          fieldType: field.fieldType,
          isRequired: field.isRequired || false,
          options: field.options || undefined,
          isSystem: true,
          sortOrder: field.sortOrder || 0,
        },
      });
    }

    // Publish catalog.initialized event
    await kafkaProducer.publish(
      KAFKA_TOPICS.CATALOG_INITIALIZED,
      { tenantId, storeType, categoriesCount: defaults.categories.length },
      tenantId,
    );

    logger.info('Catalog seeded for tenant', { tenantId, storeType });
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
  logger.error('Failed to start catalog-service', { error: error.message });
  process.exit(1);
});
