import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthenticatedRequest, Permission, ROLE_PERMISSIONS } from '../types';
import { RedisClient } from '../redis/redis-client';
import { logger } from '../utils/logger';

interface TokenPayload {
  userId: string;
  tenantId: string;
  role: string;
  permissions: string[];
  storeType: string;
  type: 'access' | 'refresh';
}

/**
 * Authentication middleware - validates JWT tokens and API keys
 */
export function authMiddleware(options?: {
  optional?: boolean;
  allowApiKey?: boolean;
}) {
  const { optional = false, allowApiKey = true } = options || {};

  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      const apiKey = req.headers['x-api-key'] as string;

      // Try JWT authentication
      if (authHeader?.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        const decoded = await verifyToken(token);

        if (decoded) {
          req.userId = decoded.userId;
          if (!req.tenant) {
            req.tenant = {
              tenantId: decoded.tenantId,
              userId: decoded.userId,
              role: decoded.role as AuthenticatedRequest['tenant'] extends undefined ? never : NonNullable<AuthenticatedRequest['tenant']>['role'],
              permissions: decoded.permissions as Permission[],
              storeType: decoded.storeType as AuthenticatedRequest['tenant'] extends undefined ? never : NonNullable<AuthenticatedRequest['tenant']>['storeType'],
            };
          }
          next();
          return;
        }
      }

      // Try API key authentication
      if (allowApiKey && apiKey) {
        const keyData = await verifyApiKey(apiKey);

        if (keyData) {
          req.userId = keyData.userId;
          req.apiKeyId = keyData.apiKeyId;
          if (!req.tenant) {
            req.tenant = {
              tenantId: keyData.tenantId,
              userId: keyData.userId,
              role: 'admin',
              permissions: ROLE_PERMISSIONS.admin,
              storeType: keyData.storeType as AuthenticatedRequest['tenant'] extends undefined ? never : NonNullable<AuthenticatedRequest['tenant']>['storeType'],
            };
          }
          next();
          return;
        }
      }

      // No valid authentication found
      if (optional) {
        next();
        return;
      }

      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Valid authentication credentials are required.',
        },
      });
    } catch (error) {
      logger.error('Auth middleware error', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTH_ERROR',
          message: 'Authentication failed.',
        },
      });
    }
  };
}

/**
 * Permission check middleware - must be used after authMiddleware
 */
export function requirePermission(...requiredPermissions: Permission[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.tenant) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required.',
        },
      });
      return;
    }

    const userPermissions = req.tenant.permissions;
    const hasPermission = requiredPermissions.every((perm) =>
      userPermissions.includes(perm),
    );

    if (!hasPermission) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient permissions for this action.',
          details: { required: requiredPermissions },
        },
      });
      return;
    }

    next();
  };
}

async function verifyToken(token: string): Promise<TokenPayload | null> {
  try {
    const secret = process.env.JWT_SECRET || 'default-secret';
    const decoded = jwt.verify(token, secret) as TokenPayload;

    if (decoded.type !== 'access') {
      return null;
    }

    // Check if token is blacklisted (for logout)
    const redis = RedisClient.getInstance();
    const isBlacklisted = await redis.get(`blacklist:token:${token}`);
    if (isBlacklisted) {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
}

async function verifyApiKey(
  apiKey: string,
): Promise<{ userId: string; tenantId: string; apiKeyId: string; storeType: string } | null> {
  try {
    const redis = RedisClient.getInstance();
    // Look up hashed API key
    const crypto = await import('crypto');
    const hashedKey = crypto.createHash('sha256').update(apiKey).digest('hex');
    const keyData = await redis.get(`apikey:${hashedKey}`);

    if (!keyData) {
      return null;
    }

    return JSON.parse(keyData);
  } catch {
    return null;
  }
}
