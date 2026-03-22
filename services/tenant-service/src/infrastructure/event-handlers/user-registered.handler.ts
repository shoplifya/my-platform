import { PrismaClient } from '@prisma/client';
import { EventEnvelope, KafkaProducer, KAFKA_TOPICS, RedisClient, logger } from '@saas-platform/shared';
import { UserRegisteredEvent } from './event-types';

interface UserRegisteredData {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
}

/**
 * Handles user.registered events from auth-service.
 * Creates a default tenant/store for the new user.
 * This is part of the event-driven flow:
 *   user.registered → tenant.created → subscription.activated
 */
export class UserRegisteredHandler {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly kafkaProducer: KafkaProducer,
  ) {}

  async handle(envelope: EventEnvelope<UserRegisteredData>): Promise<void> {
    const { userId, email, firstName } = envelope.data;

    logger.info('Processing user.registered event', { userId, email });

    // Generate a slug from the user's name
    const baseSlug = `${firstName.toLowerCase()}-store`.replace(/[^a-z0-9-]/g, '');
    let slug = baseSlug;
    let counter = 1;

    // Ensure unique slug
    while (await this.prisma.tenant.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    const platformDomain = process.env.PLATFORM_DOMAIN || 'platform.com';

    // Create default tenant
    const tenant = await this.prisma.$transaction(async (tx) => {
      const newTenant = await tx.tenant.create({
        data: {
          ownerId: userId,
          name: `${firstName}'s Store`,
          slug,
          storeType: 'ecommerce', // Default store type
          status: 'active',
          settings: {},
          metadata: {},
        },
      });

      // Create subdomain
      await tx.tenantDomain.create({
        data: {
          tenantId: newTenant.id,
          domain: `${slug}.${platformDomain}`,
          type: 'subdomain',
          isVerified: true,
          sslStatus: 'active',
          verifiedAt: new Date(),
        },
      });

      // Create default store config
      await tx.storeConfig.create({
        data: { tenantId: newTenant.id },
      });

      // Create analytics config
      await tx.analyticsConfig.create({
        data: { tenantId: newTenant.id },
      });

      // Create subscription ref (trial)
      await tx.subscriptionRef.create({
        data: {
          tenantId: newTenant.id,
          subscriptionId: 'pending',
          plan: 'trial',
          status: 'active',
          trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
      });

      return newTenant;
    });

    // Cache in Redis
    const redis = RedisClient.getInstance();
    await Promise.all([
      redis.set(`tenant:${tenant.id}:status`, 'active'),
      redis.set(
        `tenant:${tenant.id}:config`,
        JSON.stringify({ tenantId: tenant.id, storeType: tenant.storeType }),
      ),
      redis.set(
        `subdomain:${slug}`,
        JSON.stringify({ tenantId: tenant.id, storeType: tenant.storeType }),
      ),
    ]);

    // Publish tenant.created event
    await this.kafkaProducer.publish(
      KAFKA_TOPICS.TENANT_CREATED,
      {
        tenantId: tenant.id,
        ownerId: userId,
        name: tenant.name,
        slug: tenant.slug,
        storeType: tenant.storeType,
      },
      tenant.id,
      userId,
    );

    logger.info('Default tenant created for new user', {
      userId,
      tenantId: tenant.id,
      slug: tenant.slug,
    });
  }
}
