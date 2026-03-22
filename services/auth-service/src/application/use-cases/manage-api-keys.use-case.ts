import crypto from 'crypto';
import { ITokenRepository } from '../../domain/repositories/token.repository';
import { CreateApiKeyInput } from '../dtos/auth.dto';
import { generateApiKey } from '@saas-platform/shared/dist/utils/id-generator';
import { AppError } from '@saas-platform/shared/dist/middleware/error-handler';
import { RedisClient, logger } from '@saas-platform/shared';

interface CreateApiKeyResult {
  id: string;
  name: string;
  keyPrefix: string;
  apiKey: string; // Only returned once on creation
  permissions: string[];
  expiresAt: Date | null;
}

export class ManageApiKeysUseCase {
  constructor(private readonly tokenRepository: ITokenRepository) {}

  async createApiKey(
    userId: string,
    tenantId: string,
    input: CreateApiKeyInput,
    storeType: string,
  ): Promise<CreateApiKeyResult> {
    const apiKey = generateApiKey();
    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
    const keyPrefix = apiKey.substring(0, 10);

    let expiresAt: Date | null = null;
    if (input.expiresInDays) {
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + input.expiresInDays);
    }

    const created = await this.tokenRepository.createApiKey({
      userId,
      tenantId,
      name: input.name,
      keyHash,
      keyPrefix,
      permissions: input.permissions || [],
      expiresAt,
      lastUsedAt: null,
      isActive: true,
    });

    // Cache the API key in Redis for fast lookups
    const redis = RedisClient.getInstance();
    await redis.set(
      `apikey:${keyHash}`,
      JSON.stringify({
        userId,
        tenantId,
        apiKeyId: created.id,
        storeType,
      }),
    );

    logger.info('API key created', { userId, tenantId, keyId: created.id });

    return {
      id: created.id,
      name: created.name,
      keyPrefix,
      apiKey, // Only time the full key is returned
      permissions: created.permissions,
      expiresAt: created.expiresAt,
    };
  }

  async listApiKeys(userId: string, tenantId: string) {
    return this.tokenRepository.getUserApiKeys(userId, tenantId);
  }

  async revokeApiKey(
    apiKeyId: string,
    userId: string,
    tenantId: string,
  ): Promise<void> {
    const keys = await this.tokenRepository.getUserApiKeys(userId, tenantId);
    const key = keys.find((k) => k.id === apiKeyId);

    if (!key) {
      throw new AppError('API key not found', 404, 'API_KEY_NOT_FOUND');
    }

    await this.tokenRepository.revokeApiKey(apiKeyId);

    // Remove from Redis cache
    const redis = RedisClient.getInstance();
    await redis.del(`apikey:${key.keyHash}`);

    logger.info('API key revoked', { userId, tenantId, keyId: apiKeyId });
  }
}
