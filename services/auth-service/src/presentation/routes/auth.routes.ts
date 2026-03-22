import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { EmployeeController } from '../controllers/employee.controller';
import { ApiKeyController } from '../controllers/api-key.controller';
import { authMiddleware, requirePermission } from '@saas-platform/shared/dist/middleware/auth';

export function createAuthRoutes(
  authController: AuthController,
  employeeController: EmployeeController,
  apiKeyController: ApiKeyController,
): Router {
  const router = Router();

  // ==========================================
  // Public routes (no auth required)
  // ==========================================

  // POST /api/auth/register - Register a new user
  router.post('/register', authController.register);

  // POST /api/auth/login - Login with email/password
  router.post('/login', authController.login);

  // POST /api/auth/refresh - Refresh access token
  router.post('/refresh', authController.refreshToken);

  // OAuth routes
  // GET /api/auth/google - Initiate Google OAuth
  // GET /api/auth/google/callback - Google OAuth callback
  // GET /api/auth/github - Initiate GitHub OAuth
  // GET /api/auth/github/callback - GitHub OAuth callback

  // ==========================================
  // Protected routes (auth required)
  // ==========================================

  // POST /api/auth/logout - Logout (blacklist token)
  router.post('/logout', authMiddleware(), authController.logout);

  // GET /api/auth/profile - Get current user profile
  router.get('/profile', authMiddleware(), authController.getProfile);

  // PUT /api/auth/password - Change password
  router.put('/password', authMiddleware(), authController.changePassword);

  // ==========================================
  // Employee management (requires employee:write)
  // ==========================================

  // POST /api/auth/employees/invite - Invite an employee
  router.post(
    '/employees/invite',
    authMiddleware(),
    requirePermission('employee:write'),
    employeeController.inviteEmployee,
  );

  // GET /api/auth/employees - List all employees
  router.get(
    '/employees',
    authMiddleware(),
    requirePermission('employee:read'),
    employeeController.listEmployees,
  );

  // PUT /api/auth/employees/:memberId/role - Update employee role
  router.put(
    '/employees/:memberId/role',
    authMiddleware(),
    requirePermission('employee:write'),
    employeeController.updateEmployeeRole,
  );

  // DELETE /api/auth/employees/:memberId - Remove employee
  router.delete(
    '/employees/:memberId',
    authMiddleware(),
    requirePermission('employee:delete'),
    employeeController.removeEmployee,
  );

  // ==========================================
  // API Key management
  // ==========================================

  // POST /api/auth/api-keys - Create a new API key
  router.post(
    '/api-keys',
    authMiddleware(),
    requirePermission('settings:write'),
    apiKeyController.createApiKey,
  );

  // GET /api/auth/api-keys - List API keys
  router.get(
    '/api-keys',
    authMiddleware(),
    requirePermission('settings:read'),
    apiKeyController.listApiKeys,
  );

  // DELETE /api/auth/api-keys/:keyId - Revoke API key
  router.delete(
    '/api-keys/:keyId',
    authMiddleware(),
    requirePermission('settings:write'),
    apiKeyController.revokeApiKey,
  );

  return router;
}
