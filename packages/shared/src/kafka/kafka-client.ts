import { Kafka, KafkaConfig, logLevel } from 'kafkajs';
import { logger } from '../utils/logger';

export class KafkaClient {
  private static instance: Kafka;

  static getInstance(config?: Partial<KafkaConfig>): Kafka {
    if (!KafkaClient.instance) {
      const brokers = process.env.KAFKA_BROKERS?.split(',') || ['localhost:9092'];
      const clientId = process.env.SERVICE_NAME || 'saas-platform';

      KafkaClient.instance = new Kafka({
        clientId,
        brokers,
        logLevel: logLevel.WARN,
        retry: {
          initialRetryTime: 100,
          retries: 8,
        },
        ...config,
      });

      logger.info(`Kafka client initialized with brokers: ${brokers.join(', ')}`);
    }

    return KafkaClient.instance;
  }
}
