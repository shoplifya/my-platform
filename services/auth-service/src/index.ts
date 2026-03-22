import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import {
  KafkaProducer,
  errorHandler,
  requestLogger,
  rateLimitMiddleware,
  logger,
} from '@saas-platform/shared';
import { config } from './config';
import { getPrismaClient, disconnectPrisma } from './infrastructure/database/prisma';
import { PrismaUserRepository } from './infrastructure/repositories/prisma-user.repository';
import { PrismaTokenRepository } from './infrastructure/repositories/prisma-token.repository';
import { RegisterUseCase } from './application/use-cases/register.use-case';
import { LoginUseCase } from './application/use-cases/login.use-case';
import { RefreshTokenUseCase } from './application/use-cases/refresh-token.use-case';
import { ManageApiKeysUseCase } from './application/use-cases/manage-api-keys.use-case';
import { AuthController } from './presentation/controllers/auth.controller';
import { EmployeeController } from './presentation/controllers/employee.controller';
import { ApiKeyController } from './presentation/controllers/api-key.controller';
import { createAuthRoutes } from './presentation/routes/auth.routes';

async function bootstrap(): Promise<void> {
  const app = express();

  // Global middleware
  app.use(helmet());
  app.use(cors({
    origin: config.frontendUrl,
    credentials: true,
  }));
  app.use(express.json({ limit: '10mb' }));
  app.use(requestLogger);
  app.use(rateLimitMiddleware({
    windowMs: 60000,
    maxRequests: 100,
    skipPaths: ['/health', '/ready'],
  }));

  // Health check endpoints
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: config.serviceName });
  });

  app.get('/ready', async (_req, res) => {
    try {
      const prisma = getPrismaClient();
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ready', service: config.serviceName });
    } catch {
      res.status(503).json({ status: 'not ready', service: config.serviceName });
    }
  });

  // Initialize dependencies
  const prisma = getPrismaClient();
  const kafkaProducer = new KafkaProducer();

  // Repositories
  const userRepository = new PrismaUserRepository(prisma);
  const tokenRepository = new PrismaTokenRepository(prisma);

  // Use cases
  const registerUseCase = new RegisterUseCase(userRepository, kafkaProducer);
  const loginUseCase = new LoginUseCase(userRepository, tokenRepository, kafkaProducer);
  const refreshTokenUseCase = new RefreshTokenUseCase(userRepository, tokenRepository);
  const manageApiKeysUseCase = new ManageApiKeysUseCase(tokenRepository);

  // Controllers
  const authController = new AuthController(registerUseCase, loginUseCase, refreshTokenUseCase);
  const employeeController = new EmployeeController(userRepository, kafkaProducer);
  const apiKeyController = new ApiKeyController(manageApiKeysUseCase);

  // Routes
  app.use('/api/auth', createAuthRoutes(authController, employeeController, apiKeyController));

  // Error handler (must be last)
  app.use(errorHandler);

  // Start server
  const server = app.listen(config.port, () => {
    logger.info(`${config.serviceName} running on port ${config.port}`);
  });

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}. Starting graceful shutdown...`);

    server.close(async () => {
      await kafkaProducer.disconnect();
      await disconnectPrisma();
      logger.info('Server shut down gracefully');
      process.exit(0);
    });

    // Force exit after 30 seconds
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 30000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((error) => {
  logger.error('Failed to start auth-service', { error: error.message });
  process.exit(1);
});
