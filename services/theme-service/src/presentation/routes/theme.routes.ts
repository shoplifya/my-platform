import { Router } from 'express';
import { ThemeController } from '../controllers/theme.controller';
import { authMiddleware, requirePermission } from '@saas-platform/shared/dist/middleware/auth';
import { tenantIsolationMiddleware } from '@saas-platform/shared';

export function createThemeRoutes(themeController: ThemeController): Router {
  const router = Router();

  // Public marketplace (auth optional for browsing)
  router.get('/marketplace', authMiddleware({ optional: true }), themeController.listThemes);
  router.get('/marketplace/:themeId', authMiddleware({ optional: true }), themeController.getTheme);

  // Tenant-specific routes (auth + tenant required)
  router.use(authMiddleware());
  router.use(tenantIsolationMiddleware({ skipPaths: [] }));

  // POST /api/themes/purchase - Purchase a theme
  router.post('/purchase', requirePermission('theme:purchase'), themeController.purchaseTheme);

  // POST /api/themes/apply - Apply/activate a theme
  router.post('/apply', requirePermission('theme:write'), themeController.applyTheme);

  // PUT /api/themes/customize - Customize active theme
  router.put('/customize', requirePermission('theme:write'), themeController.customizeTheme);

  // GET /api/themes/active - Get current active theme
  router.get('/active', requirePermission('theme:read'), themeController.getActiveTheme);

  // GET /api/themes/my - List purchased themes
  router.get('/my', requirePermission('theme:read'), themeController.getMyThemes);

  return router;
}
