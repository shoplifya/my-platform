import { Router } from 'express';
import { MobileController } from '../controllers/mobile.controller';
import { authMiddleware, requirePermission } from '@saas-platform/shared/dist/middleware/auth';
import { tenantIsolationMiddleware } from '@saas-platform/shared';

export function createMobileRoutes(mobileController: MobileController): Router {
  const router = Router();

  // Templates are public
  router.get('/templates', authMiddleware({ optional: true }), mobileController.getTemplates);

  // All other routes require auth + tenant
  router.use(authMiddleware());
  router.use(tenantIsolationMiddleware({ skipPaths: [] }));

  // POST /api/mobile/apps - Create mobile app
  router.post('/apps', requirePermission('mobile:write'), mobileController.createApp);

  // GET /api/mobile/apps - List mobile apps
  router.get('/apps', requirePermission('mobile:read'), mobileController.listApps);

  // GET /api/mobile/apps/:appId - Get mobile app
  router.get('/apps/:appId', requirePermission('mobile:read'), mobileController.getApp);

  // PUT /api/mobile/apps/:appId - Update mobile app
  router.put('/apps/:appId', requirePermission('mobile:write'), mobileController.updateApp);

  // POST /api/mobile/apps/:appId/build - Trigger build
  router.post('/apps/:appId/build', requirePermission('mobile:build'), mobileController.triggerBuild);

  // GET /api/mobile/apps/:appId/builds/:buildId - Get build status
  router.get('/apps/:appId/builds/:buildId', requirePermission('mobile:read'), mobileController.getBuildStatus);

  // POST /api/mobile/apps/:appId/submit - Submit to store
  router.post('/apps/:appId/submit', requirePermission('mobile:publish'), mobileController.submitToStore);

  return router;
}
