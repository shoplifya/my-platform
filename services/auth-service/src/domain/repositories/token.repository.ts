import { RefreshTokenEntity, ApiKeyEntity } from '../entities/user.entity';

export interface ITokenRepository {
  // Refresh tokens
  createRefreshToken(data: Omit<RefreshTokenEntity, 'id' | 'createdAt'>): Promise<RefreshTokenEntity>;
  findRefreshToken(token: string): Promise<RefreshTokenEntity | null>;
  revokeRefreshToken(token: string): Promise<void>;
  revokeAllUserTokens(userId: string, tenantId: string): Promise<void>;

  // API keys
  createApiKey(data: Omit<ApiKeyEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ApiKeyEntity>;
  findApiKeyByHash(keyHash: string): Promise<ApiKeyEntity | null>;
  getUserApiKeys(userId: string, tenantId: string): Promise<ApiKeyEntity[]>;
  revokeApiKey(id: string): Promise<void>;
  updateApiKeyLastUsed(id: string): Promise<void>;
}
