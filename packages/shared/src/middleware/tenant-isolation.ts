import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthenticatedRequest, TenantContext } from '../types';
import { RedisClient } from '../redis/redis-client';
import { logger } from '../utils/logger';

interface JwtPayload {
  userId: string;
  tenantId: string;
  role: string;
  permissions: string[];
  storeType: string;
}

/**
 * Tenant Isolation Middleware
 *
 * Resolves tenant context from multiple sources (priority order):
 * 1. JWT token (tenantId claim) — primary for authenticated requests
 * 2. Custom domain → DNS lookup → tenant mapping
 * 3. Subdomain: {tenant}.platform.com
 * 4. Header: X-Tenant-ID (internal service-to-service only)
 *
 * Once resolved, injects TenantContext into the request object.
 * All downstream queries MUST use req.tenant.tenantId for data isolation.
 */
export function tenantIsolationMiddleware(options?: {
  allowServiceToService?: boolean;
  skipPaths?: string[];
}) {
  const { allowServiceToService = false, skipPaths = [] } = options || {};

  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    // Skip for health checks and public paths
    if (skipPaths.some((path) => req.path.startsWith(path))) {
      next();
      return;
    }

    try {
      let tenantContext: TenantContext | null = null;

      // Strategy 1: Extract from JWT token
      const authHeader = req.headers.authorization;
      if (authHeader?.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        tenantContext = await resolveFromJwt(token);
      }

      // Strategy 2: Extract from custom domain
      if (!tenantContext) {
        const host = req.hostname;
        tenantContext = await resolveFromDomain(host);
      }

      // Strategy 3: Extract from subdomain
      if (!tenantContext) {
        const host = req.hostname;
        tenantContext = await resolveFromSubdomain(host);
      }

      // Strategy 4: Service-to-service via header (internal only)
      if (!tenantContext && allowServiceToService) {
        const serviceTenantId = req.headers['x-tenant-id'] as string;
        const serviceSecret = req.headers['x-service-secret'] as string;

        if (serviceTenantId && serviceSecret) {
          tenantContext = await resolveFromServiceHeader(serviceTenantId, serviceSecret);
        }
      }

      if (!tenantContext) {
        res.status(401).json({
          success: false,
          error: {
            code: 'TENANT_NOT_RESOLVED',
            message: 'Unable to resolve tenant context. Provide a valid token or use a registered domain.',
          },
        });
        return;
      }

      // Validate tenant is active
      const isActive = await validateTenantActive(tenantContext.tenantId);
      if (!isActive) {
        res.status(403).json({
          success: false,
          error: {
            code: 'TENANT_SUSPENDED',
            message: 'This tenant account has been suspended.',
          },
        });
        return;
      }

      // Inject tenant context into request
      req.tenant = tenantContext;
      req.userId = tenantContext.userId;

      logger.info('Tenant context resolved', {
        tenantId: tenantContext.tenantId,
        userId: tenantContext.userId,
        role: tenantContext.role,
      });

      next();
    } catch (error) {
      logger.error('Tenant isolation middleware error', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      res.status(500).json({
        success: false,
        error: {
          code: 'TENANT_RESOLUTION_ERROR',
          message: 'Internal error resolving tenant context.',
        },
      });
    }
  };
}

async function resolveFromJwt(token: string): Promise<TenantContext | null> {
  try {
    const secret = process.env.JWT_SECRET || 'default-secret';
    const decoded = jwt.verify(token, secret) as JwtPayload;

    if (!decoded.tenantId) {
      return null;
    }

    return {
      tenantId: decoded.tenantId,
      userId: decoded.userId,
      role: decoded.role as TenantContext['role'],
      permissions: decoded.permissions as TenantContext['permissions'],
      storeType: decoded.storeType as TenantContext['storeType'],
    };
  } catch {
    return null;
  }
}

async function resolveFromDomain(host: string): Promise<TenantContext | null> {
  try {
    const redis = RedisClient.getInstance();
    const tenantData = await redis.get(`domain:${host}`);

    if (!tenantData) {
      return null;
    }

    const tenant = JSON.parse(tenantData) as {
      tenantId: string;
      storeType: string;
    };

    // For domain-based resolution, we return a minimal context
    // The auth middleware will enrich it with user details
    return {
      tenantId: tenant.tenantId,
      userId: '', // Will be set by auth middleware
      role: 'viewer',
      permissions: ['store:read', 'catalog:read'],
      storeType: tenant.storeType as TenantContext['storeType'],
    };
  } catch {
    return null;
  }
}

async function resolveFromSubdomain(host: string): Promise<TenantContext | null> {
  const platformDomain = process.env.PLATFORM_DOMAIN || 'platform.com';
  if (!host.endsWith(`.${platformDomain}`)) {
    return null;
  }

  const subdomain = host.replace(`.${platformDomain}`, '');
  if (!subdomain || subdomain.includes('.')) {
    return null;
  }

  try {
    const redis = RedisClient.getInstance();
    const tenantData = await redis.get(`subdomain:${subdomain}`);

    if (!tenantData) {
      return null;
    }

    const tenant = JSON.parse(tenantData) as {
      tenantId: string;
      storeType: string;
    };

    return {
      tenantId: tenant.tenantId,
      userId: '',
      role: 'viewer',
      permissions: ['store:read', 'catalog:read'],
      storeType: tenant.storeType as TenantContext['storeType'],
    };
  } catch {
    return null;
  }
}

async function resolveFromServiceHeader(
  tenantId: string,
  serviceSecret: string,
): Promise<TenantContext | null> {
  const expectedSecret = process.env.INTERNAL_SERVICE_SECRET;
  if (!expectedSecret || serviceSecret !== expectedSecret) {
    logger.warn('Invalid service-to-service secret');
    return null;
  }

  try {
    const redis = RedisClient.getInstance();
    const tenantData = await redis.get(`tenant:${tenantId}:config`);

    if (!tenantData) {
      return null;
    }

    const tenant = JSON.parse(tenantData) as {
      tenantId: string;
      storeType: string;
    };

    return {
      tenantId: tenant.tenantId,
      userId: 'service',
      role: 'admin',
      permissions: [],
      storeType: tenant.storeType as TenantContext['storeType'],
    };
  } catch {
    return null;
  }
}

async function validateTenantActive(tenantId: string): Promise<boolean> {
  try {
    const redis = RedisClient.getInstance();
    const status = await redis.get(`tenant:${tenantId}:status`);

    // If no status cached, assume active (will be validated on next cache refresh)
    if (!status) {
      return true;
    }

    return status === 'active';
  } catch {
    // On Redis failure, allow the request (fail open for availability)
    logger.warn('Failed to validate tenant status from Redis, allowing request');
    return true;
  }
}
