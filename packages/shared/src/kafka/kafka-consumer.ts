import { Consumer, EachMessagePayload } from 'kafkajs';
import { KafkaClient } from './kafka-client';
import { EventEnvelope } from '../types';
import { logger } from '../utils/logger';

export type EventHandler<T = unknown> = (envelope: EventEnvelope<T>) => Promise<void>;

export class KafkaConsumer {
  private consumer: Consumer;
  private handlers: Map<string, EventHandler[]> = new Map();
  private connected = false;

  constructor(groupId: string) {
    const kafka = KafkaClient.getInstance();
    this.consumer = kafka.consumer({
      groupId,
      sessionTimeout: 30000,
      heartbeatInterval: 3000,
    });
  }

  on<T = unknown>(topic: string, handler: EventHandler<T>): void {
    const existing = this.handlers.get(topic) || [];
    existing.push(handler as EventHandler);
    this.handlers.set(topic, existing);
  }

  async subscribe(topics: string[]): Promise<void> {
    if (!this.connected) {
      await this.consumer.connect();
      this.connected = true;
    }

    for (const topic of topics) {
      await this.consumer.subscribe({ topic, fromBeginning: false });
    }

    logger.info(`Kafka consumer subscribed to topics: ${topics.join(', ')}`);
  }

  async start(): Promise<void> {
    await this.consumer.run({
      eachMessage: async (payload: EachMessagePayload) => {
        const { topic, message } = payload;

        try {
          if (!message.value) {
            logger.warn(`Empty message received on topic ${topic}`);
            return;
          }

          const envelope: EventEnvelope = JSON.parse(message.value.toString());
          const handlers = this.handlers.get(topic) || [];

          logger.info(`Processing event from ${topic}`, {
            eventId: envelope.eventId,
            tenantId: envelope.tenantId,
          });

          for (const handler of handlers) {
            await handler(envelope);
          }
        } catch (error) {
          logger.error(`Error processing message from ${topic}`, {
            error: error instanceof Error ? error.message : 'Unknown error',
            offset: message.offset,
          });
        }
      },
    });

    logger.info('Kafka consumer started');
  }

  async disconnect(): Promise<void> {
    if (this.connected) {
      await this.consumer.disconnect();
      this.connected = false;
      logger.info('Kafka consumer disconnected');
    }
  }
}
