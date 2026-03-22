import { Request } from 'express';

export type StoreType =
  | 'restaurant'
  | 'real_estate'
  | 'ecommerce'
  | 'hospital'
  | 'school'
  | 'booking';

export type UserRole = 'owner' | 'admin' | 'manager' | 'employee' | 'viewer';

export type Permission =
  | 'store:read'
  | 'store:write'
  | 'store:delete'
  | 'catalog:read'
  | 'catalog:write'
  | 'catalog:delete'
  | 'order:read'
  | 'order:write'
  | 'order:delete'
  | 'theme:read'
  | 'theme:write'
  | 'theme:purchase'
  | 'employee:read'
  | 'employee:write'
  | 'employee:delete'
  | 'analytics:read'
  | 'payment:read'
  | 'payment:write'
  | 'settings:read'
  | 'settings:write'
  | 'notification:read'
  | 'notification:write'
  | 'mobile:read'
  | 'mobile:write'
  | 'mobile:build'
  | 'mobile:publish';

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  owner: [
    'store:read', 'store:write', 'store:delete',
    'catalog:read', 'catalog:write', 'catalog:delete',
    'order:read', 'order:write', 'order:delete',
    'theme:read', 'theme:write', 'theme:purchase',
    'employee:read', 'employee:write', 'employee:delete',
    'analytics:read',
    'payment:read', 'payment:write',
    'settings:read', 'settings:write',
    'notification:read', 'notification:write',
    'mobile:read', 'mobile:write', 'mobile:build', 'mobile:publish',
  ],
  admin: [
    'store:read', 'store:write',
    'catalog:read', 'catalog:write', 'catalog:delete',
    'order:read', 'order:write', 'order:delete',
    'theme:read', 'theme:write', 'theme:purchase',
    'employee:read', 'employee:write',
    'analytics:read',
    'payment:read',
    'settings:read', 'settings:write',
    'notification:read', 'notification:write',
    'mobile:read', 'mobile:write', 'mobile:build',
  ],
  manager: [
    'store:read',
    'catalog:read', 'catalog:write',
    'order:read', 'order:write',
    'theme:read',
    'employee:read',
    'analytics:read',
    'notification:read', 'notification:write',
  ],
  employee: [
    'store:read',
    'catalog:read',
    'order:read', 'order:write',
    'notification:read',
  ],
  viewer: [
    'store:read',
    'catalog:read',
    'order:read',
    'notification:read',
  ],
};

export interface TenantContext {
  tenantId: string;
  userId: string;
  role: UserRole;
  permissions: Permission[];
  storeType: StoreType;
}

export interface AuthenticatedRequest extends Request {
  tenant?: TenantContext;
  userId?: string;
  apiKeyId?: string;
}

export interface EventEnvelope<T = unknown> {
  eventId: string;
  eventType: string;
  tenantId: string;
  userId?: string;
  timestamp: string;
  version: number;
  data: T;
  metadata?: Record<string, string>;
}

export interface ServiceEvent {
  topic: string;
  envelope: EventEnvelope;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: Record<string, unknown>;
}
