import { PrismaClient } from '@prisma/client';
import { IUserRepository } from '../../domain/repositories/user.repository';
import { UserEntity, TenantMemberEntity } from '../../domain/entities/user.entity';

export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<UserEntity | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  }

  async create(
    data: Omit<UserEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<UserEntity> {
    return this.prisma.user.create({
      data: {
        ...data,
        email: data.email.toLowerCase(),
      },
    });
  }

  async update(id: string, data: Partial<UserEntity>): Promise<UserEntity> {
    return this.prisma.user.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.user.delete({ where: { id } });
  }

  async findByOAuthProvider(
    provider: string,
    providerId: string,
  ): Promise<UserEntity | null> {
    const oauth = await this.prisma.oAuthAccount.findUnique({
      where: {
        provider_providerId: { provider, providerId },
      },
      include: { user: true },
    });

    return oauth?.user || null;
  }

  async linkOAuthAccount(
    userId: string,
    provider: string,
    providerId: string,
    tokens?: {
      accessToken?: string;
      refreshToken?: string;
      expiresAt?: Date;
    },
  ): Promise<void> {
    await this.prisma.oAuthAccount.upsert({
      where: {
        provider_providerId: { provider, providerId },
      },
      create: {
        userId,
        provider,
        providerId,
        accessToken: tokens?.accessToken,
        refreshToken: tokens?.refreshToken,
        expiresAt: tokens?.expiresAt,
      },
      update: {
        accessToken: tokens?.accessToken,
        refreshToken: tokens?.refreshToken,
        expiresAt: tokens?.expiresAt,
      },
    });
  }

  async getTenantMembership(
    userId: string,
    tenantId: string,
  ): Promise<TenantMemberEntity | null> {
    return this.prisma.tenantMember.findUnique({
      where: {
        userId_tenantId: { userId, tenantId },
      },
    });
  }

  async getUserTenants(userId: string): Promise<TenantMemberEntity[]> {
    return this.prisma.tenantMember.findMany({
      where: { userId, isActive: true },
    });
  }

  async addToTenant(
    data: Omit<TenantMemberEntity, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<TenantMemberEntity> {
    return this.prisma.tenantMember.create({ data });
  }

  async updateTenantMembership(
    id: string,
    data: Partial<TenantMemberEntity>,
  ): Promise<TenantMemberEntity> {
    return this.prisma.tenantMember.update({
      where: { id },
      data,
    });
  }

  async removeFromTenant(userId: string, tenantId: string): Promise<void> {
    await this.prisma.tenantMember.delete({
      where: {
        userId_tenantId: { userId, tenantId },
      },
    });
  }

  async getTenantMembers(tenantId: string): Promise<TenantMemberEntity[]> {
    return this.prisma.tenantMember.findMany({
      where: { tenantId, isActive: true },
    });
  }
}
