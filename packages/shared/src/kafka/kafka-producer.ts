import { Producer } from 'kafkajs';
import { v4 as uuidv4 } from 'uuid';
import { KafkaClient } from './kafka-client';
import { EventEnvelope } from '../types';
import { logger } from '../utils/logger';

export class KafkaProducer {
  private producer: Producer;
  private connected = false;

  constructor() {
    const kafka = KafkaClient.getInstance();
    this.producer = kafka.producer({
      idempotent: true,
      maxInFlightRequests: 5,
    });
  }

  async connect(): Promise<void> {
    if (!this.connected) {
      await this.producer.connect();
      this.connected = true;
      logger.info('Kafka producer connected');
    }
  }

  async publish<T>(
    topic: string,
    data: T,
    tenantId: string,
    userId?: string,
    metadata?: Record<string, string>,
  ): Promise<void> {
    await this.connect();

    const envelope: EventEnvelope<T> = {
      eventId: uuidv4(),
      eventType: topic,
      tenantId,
      userId,
      timestamp: new Date().toISOString(),
      version: 1,
      data,
      metadata,
    };

    await this.producer.send({
      topic,
      messages: [
        {
          key: tenantId,
          value: JSON.stringify(envelope),
          headers: {
            eventType: topic,
            tenantId,
            eventId: envelope.eventId,
            timestamp: envelope.timestamp,
          },
        },
      ],
    });

    logger.info(`Event published to ${topic}`, {
      eventId: envelope.eventId,
      tenantId,
    });
  }

  async disconnect(): Promise<void> {
    if (this.connected) {
      await this.producer.disconnect();
      this.connected = false;
      logger.info('Kafka producer disconnected');
    }
  }
}
