import jwt from 'jsonwebtoken';
import { IUserRepository } from '../../domain/repositories/user.repository';
import { ITokenRepository } from '../../domain/repositories/token.repository';
import { config } from '../../config';
import { generateRefreshToken } from '@saas-platform/shared/dist/utils/id-generator';
import { AppError } from '@saas-platform/shared/dist/middleware/error-handler';
import { ROLE_PERMISSIONS, UserRole, Permission, logger } from '@saas-platform/shared';

interface RefreshResult {
  accessToken: string;
  refreshToken: string;
}

export class RefreshTokenUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly tokenRepository: ITokenRepository,
  ) {}

  async execute(refreshToken: string): Promise<RefreshResult> {
    // Find the refresh token
    const storedToken = await this.tokenRepository.findRefreshToken(refreshToken);
    if (!storedToken) {
      throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    if (storedToken.isRevoked) {
      // Possible token reuse attack - revoke all tokens for this user
      await this.tokenRepository.revokeAllUserTokens(
        storedToken.userId,
        storedToken.tenantId,
      );
      logger.warn('Refresh token reuse detected', {
        userId: storedToken.userId,
        tenantId: storedToken.tenantId,
      });
      throw new AppError('Token has been revoked. Please log in again.', 401, 'TOKEN_REVOKED');
    }

    if (new Date() > storedToken.expiresAt) {
      throw new AppError('Refresh token has expired', 401, 'TOKEN_EXPIRED');
    }

    // Revoke the old refresh token (rotation)
    await this.tokenRepository.revokeRefreshToken(refreshToken);

    // Get user
    const user = await this.userRepository.findById(storedToken.userId);
    if (!user || !user.isActive) {
      throw new AppError('User not found or deactivated', 401, 'USER_NOT_FOUND');
    }

    // Get tenant membership for permissions
    const membership = await this.userRepository.getTenantMembership(
      user.id,
      storedToken.tenantId,
    );

    const role = (membership?.role || 'owner') as UserRole;
    const basePermissions = ROLE_PERMISSIONS[role] || [];
    const customPermissions = membership?.permissions || [];
    const permissions = [...new Set([...basePermissions, ...customPermissions])] as Permission[];

    // Generate new tokens
    const accessToken = jwt.sign(
      {
        userId: user.id,
        tenantId: storedToken.tenantId,
        role,
        permissions,
        storeType: 'ecommerce',
        type: 'access',
      },
      config.jwt.secret,
      { expiresIn: config.jwt.accessExpiry as string },
    );

    const newRefreshToken = generateRefreshToken();
    const refreshExpiresAt = new Date();
    refreshExpiresAt.setDate(refreshExpiresAt.getDate() + 7);

    await this.tokenRepository.createRefreshToken({
      userId: user.id,
      tenantId: storedToken.tenantId,
      token: newRefreshToken,
      userAgent: null,
      ipAddress: null,
      expiresAt: refreshExpiresAt,
      isRevoked: false,
    });

    return {
      accessToken,
      refreshToken: newRefreshToken,
    };
  }
}
