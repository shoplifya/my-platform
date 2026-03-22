import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { IUserRepository } from '../../domain/repositories/user.repository';
import { ITokenRepository } from '../../domain/repositories/token.repository';
import { KafkaProducer, KAFKA_TOPICS, logger, ROLE_PERMISSIONS } from '@saas-platform/shared';
import { LoginInput } from '../dtos/auth.dto';
import { UserLoginEvent } from '../../domain/events/auth.events';
import { config } from '../../config';
import { generateRefreshToken } from '@saas-platform/shared/dist/utils/id-generator';
import { AppError } from '@saas-platform/shared/dist/middleware/error-handler';
import { Permission, UserRole } from '@saas-platform/shared';

interface LoginResult {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  tenant: {
    tenantId: string;
    role: string;
    permissions: string[];
  } | null;
}

export class LoginUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly tokenRepository: ITokenRepository,
    private readonly kafkaProducer: KafkaProducer,
  ) {}

  async execute(input: LoginInput, ipAddress?: string, userAgent?: string): Promise<LoginResult> {
    // Find user
    const user = await this.userRepository.findByEmail(input.email);
    if (!user) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.isActive) {
      throw new AppError('Account is deactivated', 403, 'ACCOUNT_DEACTIVATED');
    }

    if (!user.passwordHash) {
      throw new AppError(
        'This account uses social login. Please sign in with your OAuth provider.',
        401,
        'OAUTH_ONLY',
      );
    }

    // Verify password
    const isValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isValid) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    // Get tenant membership
    let tenantMembership = null;
    let tenantId = user.id; // Default to userId if no tenant

    if (input.tenantId) {
      tenantMembership = await this.userRepository.getTenantMembership(user.id, input.tenantId);
      if (!tenantMembership) {
        throw new AppError('You are not a member of this tenant', 403, 'NOT_TENANT_MEMBER');
      }
      tenantId = input.tenantId;
    } else {
      // Get the first active tenant
      const tenants = await this.userRepository.getUserTenants(user.id);
      if (tenants.length > 0) {
        tenantMembership = tenants[0];
        tenantId = tenants[0].tenantId;
      }
    }

    // Build permissions
    const role = (tenantMembership?.role || 'owner') as UserRole;
    const basePermissions = ROLE_PERMISSIONS[role] || [];
    const customPermissions = tenantMembership?.permissions || [];
    const permissions = [...new Set([...basePermissions, ...customPermissions])] as Permission[];

    // Generate tokens
    const accessToken = jwt.sign(
      {
        userId: user.id,
        tenantId,
        role,
        permissions,
        storeType: 'ecommerce', // Will be resolved from tenant config
        type: 'access',
      },
      config.jwt.secret,
      { expiresIn: config.jwt.accessExpiry as string },
    );

    const refreshTokenValue = generateRefreshToken();
    const refreshExpiresAt = new Date();
    refreshExpiresAt.setDate(refreshExpiresAt.getDate() + 7);

    await this.tokenRepository.createRefreshToken({
      userId: user.id,
      tenantId,
      token: refreshTokenValue,
      userAgent: userAgent || null,
      ipAddress: ipAddress || null,
      expiresAt: refreshExpiresAt,
      isRevoked: false,
    });

    // Update last login
    await this.userRepository.update(user.id, { lastLoginAt: new Date() });

    // Publish login event
    const event: UserLoginEvent = {
      userId: user.id,
      tenantId,
      loginMethod: 'email',
      ipAddress: ipAddress || 'unknown',
      userAgent: userAgent || 'unknown',
    };

    await this.kafkaProducer.publish(
      KAFKA_TOPICS.USER_LOGIN,
      event,
      tenantId,
      user.id,
    );

    logger.info('User logged in', { userId: user.id, tenantId });

    return {
      accessToken,
      refreshToken: refreshTokenValue,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
      tenant: tenantMembership
        ? {
            tenantId: tenantMembership.tenantId,
            role: tenantMembership.role,
            permissions: permissions as string[],
          }
        : null,
    };
  }
}
