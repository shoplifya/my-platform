import express from 'express';
import { createServer } from 'http';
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
import { SocketServer } from './infrastructure/websocket/socket-server';
import { EmailService } from './infrastructure/email/email-service';
import { NotificationController } from './presentation/controllers/notification.controller';
import { ChatController } from './presentation/controllers/chat.controller';
import { createNotificationRoutes } from './presentation/routes/notification.routes';

async function bootstrap(): Promise<void> {
  const app = express();
  const httpServer = createServer(app);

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
  const socketServer = new SocketServer(httpServer);
  const emailService = new EmailService();

  // Controllers
  const notificationController = new NotificationController(prisma, socketServer);
  const chatController = new ChatController(prisma, socketServer);

  // Routes
  app.use('/api/notifications', createNotificationRoutes(notificationController, chatController));
  app.use(errorHandler);

  // ==========================================
  // Kafka Event Consumers
  // ==========================================
  const kafkaConsumer = new KafkaConsumer('notification-service-group');

  // Handle user registration → send welcome email
  kafkaConsumer.on(KAFKA_TOPICS.USER_REGISTERED, async (envelope) => {
    const { email, firstName } = envelope.data as { email: string; firstName: string };
    logger.info('Sending welcome email', { email });

    try {
      await emailService.sendWelcomeEmail(email, firstName);
    } catch (error) {
      logger.error('Failed to send welcome email', { email, error: (error as Error).message });
    }
  });

  // Handle subscription activated → notify tenant owner
  kafkaConsumer.on(KAFKA_TOPICS.SUBSCRIPTION_ACTIVATED, async (envelope) => {
    const { tenantId, plan, status } = envelope.data as {
      tenantId: string;
      plan: string;
      status: string;
    };

    if (envelope.userId) {
      await prisma.notification.create({
        data: {
          tenantId,
          userId: envelope.userId,
          type: 'subscription',
          channel: 'in_app',
          title: 'Subscription Activated',
          body: `Your ${plan} plan has been activated. Status: ${status}`,
          sentAt: new Date(),
        },
      });

      socketServer.sendToUser(envelope.userId, 'notification:new', {
        type: 'subscription',
        title: 'Subscription Activated',
        body: `Your ${plan} plan is now active.`,
      });
    }
  });

  // Handle generic notification events
  kafkaConsumer.on(KAFKA_TOPICS.NOTIFICATION_SEND, async (envelope) => {
    const data = envelope.data as {
      userId: string;
      type: string;
      title: string;
      body: string;
    };

    if (data.userId) {
      await prisma.notification.create({
        data: {
          tenantId: envelope.tenantId,
          userId: data.userId,
          type: data.type || 'general',
          channel: 'in_app',
          title: data.title || 'Notification',
          body: data.body || '',
          sentAt: new Date(),
        },
      });

      socketServer.sendToUser(data.userId, 'notification:new', data);
    }
  });

  // Handle email notification events
  kafkaConsumer.on(KAFKA_TOPICS.NOTIFICATION_EMAIL, async (envelope) => {
    const data = envelope.data as {
      type: string;
      email: string;
      tenantId: string;
      role?: string;
      invitedBy?: string;
    };

    if (data.type === 'employee_invitation') {
      try {
        await emailService.sendInvitationEmail(
          data.email,
          data.tenantId,
          data.role || 'employee',
          `https://platform.com/invite?token=placeholder`,
        );
      } catch (error) {
        logger.error('Failed to send invitation email', { error: (error as Error).message });
      }
    }
  });

  await kafkaConsumer.subscribe([
    KAFKA_TOPICS.USER_REGISTERED,
    KAFKA_TOPICS.SUBSCRIPTION_ACTIVATED,
    KAFKA_TOPICS.NOTIFICATION_SEND,
    KAFKA_TOPICS.NOTIFICATION_EMAIL,
    KAFKA_TOPICS.NOTIFICATION_PUSH,
  ]);
  await kafkaConsumer.start();

  // Start HTTP + WebSocket server
  httpServer.listen(config.port, () => {
    logger.info(`${config.serviceName} running on port ${config.port} (HTTP + WebSocket)`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}. Shutting down...`);
    httpServer.close(async () => {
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
  logger.error('Failed to start notification-service', { error: error.message });
  process.exit(1);
});
