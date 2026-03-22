import { PrismaClient } from '@prisma/client';
import { KafkaProducer, KAFKA_TOPICS, RedisClient, logger } from '@saas-platform/shared';
import { AddDomainInput } from '../dtos/tenant.dto';
import { AppError, NotFoundError } from '@saas-platform/shared/dist/middleware/error-handler';

export class ManageDomainUseCase {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly kafkaProducer: KafkaProducer,
  ) {}

  async addDomain(tenantId: string, input: AddDomainInput): Promise<{
    id: string;
    domain: string;
    type: string;
    dnsRecords: Record<string, unknown>;
  }> {
    // Check if domain is already taken
    const existing = await this.prisma.tenantDomain.findUnique({
      where: { domain: input.domain },
    });

    if (existing) {
      throw new AppError('Domain is already in use', 409, 'DOMAIN_EXISTS');
    }

    // Generate DNS verification records
    const verificationToken = `verify-${tenantId}-${Date.now()}`;
    const dnsRecords = {
      cname: {
        name: input.domain,
        value: `proxy.${process.env.PLATFORM_DOMAIN || 'platform.com'}`,
        type: 'CNAME',
      },
      txt: {
        name: `_verification.${input.domain}`,
        value: verificationToken,
        type: 'TXT',
      },
    };

    const domain = await this.prisma.tenantDomain.create({
      data: {
        tenantId,
        domain: input.domain,
        type: input.type,
        isVerified: false,
        sslStatus: 'pending',
        dnsRecords: dnsRecords as Record<string, unknown>,
      },
    });

    // Publish event
    await this.kafkaProducer.publish(
      KAFKA_TOPICS.TENANT_DOMAIN_CONFIGURED,
      {
        tenantId,
        domain: input.domain,
        type: input.type,
        action: 'added',
      },
      tenantId,
    );

    logger.info('Domain added to tenant', { tenantId, domain: input.domain });

    return {
      id: domain.id,
      domain: domain.domain,
      type: domain.type,
      dnsRecords,
    };
  }

  async verifyDomain(tenantId: string, domainId: string): Promise<{
    verified: boolean;
    sslStatus: string;
  }> {
    const domain = await this.prisma.tenantDomain.findFirst({
      where: { id: domainId, tenantId },
    });

    if (!domain) {
      throw new NotFoundError('Domain');
    }

    // In production, this would perform actual DNS verification
    // For now, we simulate a successful verification
    const verified = true;

    if (verified) {
      await this.prisma.tenantDomain.update({
        where: { id: domainId },
        data: {
          isVerified: true,
          sslStatus: 'active',
          verifiedAt: new Date(),
        },
      });

      // Cache domain mapping in Redis for fast lookups
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
      });

      if (tenant) {
        const redis = RedisClient.getInstance();
        await redis.set(
          `domain:${domain.domain}`,
          JSON.stringify({ tenantId, storeType: tenant.storeType }),
        );
      }

      logger.info('Domain verified', { tenantId, domain: domain.domain });
    }

    return {
      verified,
      sslStatus: verified ? 'active' : 'pending',
    };
  }

  async removeDomain(tenantId: string, domainId: string): Promise<void> {
    const domain = await this.prisma.tenantDomain.findFirst({
      where: { id: domainId, tenantId, type: 'custom' },
    });

    if (!domain) {
      throw new NotFoundError('Domain');
    }

    await this.prisma.tenantDomain.delete({
      where: { id: domainId },
    });

    // Remove from Redis cache
    const redis = RedisClient.getInstance();
    await redis.del(`domain:${domain.domain}`);

    logger.info('Domain removed', { tenantId, domain: domain.domain });
  }

  async listDomains(tenantId: string) {
    return this.prisma.tenantDomain.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'asc' },
    });
  }
}
