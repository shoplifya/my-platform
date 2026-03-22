import { UserEntity, TenantMemberEntity } from '../entities/user.entity';

export interface IUserRepository {
  findById(id: string): Promise<UserEntity | null>;
  findByEmail(email: string): Promise<UserEntity | null>;
  create(data: Omit<UserEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<UserEntity>;
  update(id: string, data: Partial<UserEntity>): Promise<UserEntity>;
  delete(id: string): Promise<void>;

  // OAuth
  findByOAuthProvider(provider: string, providerId: string): Promise<UserEntity | null>;
  linkOAuthAccount(userId: string, provider: string, providerId: string, tokens?: {
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: Date;
  }): Promise<void>;

  // Tenant membership
  getTenantMembership(userId: string, tenantId: string): Promise<TenantMemberEntity | null>;
  getUserTenants(userId: string): Promise<TenantMemberEntity[]>;
  addToTenant(data: Omit<TenantMemberEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<TenantMemberEntity>;
  updateTenantMembership(id: string, data: Partial<TenantMemberEntity>): Promise<TenantMemberEntity>;
  removeFromTenant(userId: string, tenantId: string): Promise<void>;
  getTenantMembers(tenantId: string): Promise<TenantMemberEntity[]>;
}
