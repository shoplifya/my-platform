import { Router } from 'express';
import { TenantController } from '../controllers/tenant.controller';
import { DomainController } from '../controllers/domain.controller';
import { authMiddleware, requirePermission } from '@saas-platform/shared/dist/middleware/auth';
import { tenantIsolationMiddleware } from '@saas-platform/shared';

export function createTenantRoutes(
  tenantController: TenantController,
  domainController: DomainController,
): Router {
  const router = Router();

  // ==========================================
  // Tenant CRUD
  // ==========================================

  // POST /api/tenants - Create a new tenant/store
  router.post('/', authMiddleware(), tenantController.createTenant);

  // GET /api/tenants/my - List user's tenants
  router.get('/my', authMiddleware(), tenantController.getUserTenants);

  // GET /api/tenants/current - Get current tenant details
  router.get(
    '/current',
    authMiddleware(),
    tenantIsolationMiddleware({ skipPaths: [] }),
    requirePermission('store:read'),
    tenantController.getTenant,
  );

  // PUT /api/tenants/current - Update tenant
  router.put(
    '/current',
    authMiddleware(),
    tenantIsolationMiddleware({ skipPaths: [] }),
    requirePermission('store:write'),
    tenantController.updateTenant,
  );

  // PUT /api/tenants/current/config - Update store config
  router.put(
    '/current/config',
    authMiddleware(),
    tenantIsolationMiddleware({ skipPaths: [] }),
    requirePermission('settings:write'),
    tenantController.updateStoreConfig,
  );

  // PUT /api/tenants/current/analytics - Update analytics config
  router.put(
    '/current/analytics',
    authMiddleware(),
    tenantIsolationMiddleware({ skipPaths: [] }),
    requirePermission('settings:write'),
    tenantController.updateAnalytics,
  );

  // ==========================================
  // Domain Management
  // ==========================================

  // POST /api/tenants/current/domains - Add custom domain
  router.post(
    '/current/domains',
    authMiddleware(),
    tenantIsolationMiddleware({ skipPaths: [] }),
    requirePermission('settings:write'),
    domainController.addDomain,
  );

  // GET /api/tenants/current/domains - List domains
  router.get(
    '/current/domains',
    authMiddleware(),
    tenantIsolationMiddleware({ skipPaths: [] }),
    requirePermission('settings:read'),
    domainController.listDomains,
  );

  // POST /api/tenants/current/domains/:domainId/verify - Verify domain
  router.post(
    '/current/domains/:domainId/verify',
    authMiddleware(),
    tenantIsolationMiddleware({ skipPaths: [] }),
    requirePermission('settings:write'),
    domainController.verifyDomain,
  );

  // DELETE /api/tenants/current/domains/:domainId - Remove domain
  router.delete(
    '/current/domains/:domainId',
    authMiddleware(),
    tenantIsolationMiddleware({ skipPaths: [] }),
    requirePermission('settings:write'),
    domainController.removeDomain,
  );

  return router;
}
