// Kafka
export { KafkaClient } from './kafka/kafka-client';
export { KafkaProducer } from './kafka/kafka-producer';
export { KafkaConsumer } from './kafka/kafka-consumer';
export { KAFKA_TOPICS } from './kafka/topics';

// Redis
export { RedisClient } from './redis/redis-client';
export { TenantCache } from './redis/tenant-cache';

// Middleware
export { tenantIsolationMiddleware } from './middleware/tenant-isolation';
export { authMiddleware } from './middleware/auth';
export { rateLimitMiddleware } from './middleware/rate-limit';
export { errorHandler } from './middleware/error-handler';
export { requestLogger } from './middleware/request-logger';

// Types
export type {
  TenantContext,
  AuthenticatedRequest,
  ServiceEvent,
  EventEnvelope,
  PaginatedResponse,
  ApiResponse,
  StoreType,
  UserRole,
  Permission,
} from './types';

// Utils
export { logger } from './utils/logger';
export { generateId } from './utils/id-generator';
export { validateSchema } from './utils/validator';
