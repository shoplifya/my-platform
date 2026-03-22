import { PrismaClient } from '@prisma/client';
import { KafkaProducer, KAFKA_TOPICS, RedisClient, logger } from '@saas-platform/shared';
import { CreateTenantInput } from '../dtos/tenant.dto';
import { STORE_TYPE_DEFAULTS } from '../../domain/entities/tenant.entity';
import { AppError } from '@saas-platform/shared/dist/middleware/error-handler';

interface CreateTenantResult {
  id: string;
  name: string;
  slug: string;
  storeType: string;
  status: string;
  subdomain: string;
}

export class CreateTenantUseCase {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly kafkaProducer: KafkaProducer,
  ) {}

  async execute(input: CreateTenantInput, userId: string): Promise<CreateTenantResult> {
    // Check slug uniqueness
    const existing = await this.prisma.tenant.findUnique({
      where: { slug: input.slug },
    });

    if (existing) {
      throw new AppError('A store with this slug already exists', 409, 'SLUG_EXISTS');
    }

    // Get store type defaults
    const storeDefaults = STORE_TYPE_DEFAULTS[input.storeType] || {};
    const platformDomain = process.env.PLATFORM_DOMAIN || 'platform.com';

    // Create tenant with all related records in a transaction
    const tenant = await this.prisma.$transaction(async (tx) => {
      // Create tenant
      const newTenant = await tx.tenant.create({
        data: {
          ownerId: userId,
          name: input.name,
          slug: input.slug,
          description: input.description,
          storeType: input.storeType,
          status: 'active',
          settings: storeDefaults,
          metadata: {},
        },
      });

      // Create default subdomain
      await tx.tenantDomain.create({
        data: {
          tenantId: newTenant.id,
          domain: `${input.slug}.${platformDomain}`,
          type: 'subdomain',
          isVerified: true,
          sslStatus: 'active',
          verifiedAt: new Date(),
        },
      });

      // Create store config
      await tx.storeConfig.create({
        data: {
          tenantId: newTenant.id,
          currency: input.currency,
          timezone: input.timezone,
          language: input.language,
          country: input.country,
          customConfig: storeDefaults,
        },
      });

      // Create analytics config
      await tx.analyticsConfig.create({
        data: {
          tenantId: newTenant.id,
        },
      });

      // Create subscription reference (free trial)
      await tx.subscriptionRef.create({
        data: {
          tenantId: newTenant.id,
          subscriptionId: 'pending',
          plan: 'trial',
          status: 'active',
          trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days
        },
      });

      return newTenant;
    });

    // Cache tenant data in Redis
    const redis = RedisClient.getInstance();
    await Promise.all([
      redis.set(
        `tenant:${tenant.id}:status`,
        'active',
      ),
      redis.set(
        `tenant:${tenant.id}:config`,
        JSON.stringify({ tenantId: tenant.id, storeType: tenant.storeType }),
      ),
      redis.set(
        `subdomain:${input.slug}`,
        JSON.stringify({ tenantId: tenant.id, storeType: tenant.storeType }),
      ),
    ]);

    // Publish tenant created event
    await this.kafkaProducer.publish(
      KAFKA_TOPICS.TENANT_CREATED,
      {
        tenantId: tenant.id,
        ownerId: userId,
        name: tenant.name,
        slug: tenant.slug,
        storeType: tenant.storeType,
        storeDefaults,
      },
      tenant.id,
      userId,
    );

    logger.info('Tenant created', {
      tenantId: tenant.id,
      slug: tenant.slug,
      storeType: tenant.storeType,
    });

    return {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      storeType: tenant.storeType,
      status: tenant.status,
      subdomain: `${input.slug}.${platformDomain}`,
    };
  }
}
