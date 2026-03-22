import { PrismaClient } from '@prisma/client';
import { ITokenRepository } from '../../domain/repositories/token.repository';
import { RefreshTokenEntity, ApiKeyEntity } from '../../domain/entities/user.entity';

export class PrismaTokenRepository implements ITokenRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createRefreshToken(
    data: Omit<RefreshTokenEntity, 'id' | 'createdAt'>,
  ): Promise<RefreshTokenEntity> {
    return this.prisma.refreshToken.create({ data });
  }

  async findRefreshToken(token: string): Promise<RefreshTokenEntity | null> {
    return this.prisma.refreshToken.findUnique({
      where: { token },
    });
  }

  async revokeRefreshToken(token: string): Promise<void> {
    await this.prisma.refreshToken.update({
      where: { token },
      data: { isRevoked: true },
    });
  }

  async revokeAllUserTokens(userId: string, tenantId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, tenantId, isRevoked: false },
      data: { isRevoked: true },
    });
  }

  async createApiKey(
    data: Omit<ApiKeyEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<ApiKeyEntity> {
    return this.prisma.apiKey.create({ data });
  }

  async findApiKeyByHash(keyHash: string): Promise<ApiKeyEntity | null> {
    return this.prisma.apiKey.findUnique({
      where: { keyHash },
    });
  }

  async getUserApiKeys(userId: string, tenantId: string): Promise<ApiKeyEntity[]> {
    return this.prisma.apiKey.findMany({
      where: { userId, tenantId, isActive: true },
    });
  }

  async revokeApiKey(id: string): Promise<void> {
    await this.prisma.apiKey.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async updateApiKeyLastUsed(id: string): Promise<void> {
    await this.prisma.apiKey.update({
      where: { id },
      data: { lastUsedAt: new Date() },
    });
  }
}
