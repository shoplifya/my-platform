import { Router } from 'express';
import { ProductController } from '../controllers/product.controller';
import { CategoryController } from '../controllers/category.controller';
import { FieldDefinitionController } from '../controllers/field-definition.controller';
import { authMiddleware, requirePermission } from '@saas-platform/shared/dist/middleware/auth';
import { tenantIsolationMiddleware } from '@saas-platform/shared';

export function createCatalogRoutes(
  productController: ProductController,
  categoryController: CategoryController,
  fieldDefinitionController: FieldDefinitionController,
): Router {
  const router = Router();

  // Apply tenant isolation to all catalog routes
  router.use(authMiddleware());
  router.use(tenantIsolationMiddleware({ skipPaths: [] }));

  // ==========================================
  // Products
  // ==========================================
  router.post('/products', requirePermission('catalog:write'), productController.createProduct);
  router.get('/products', requirePermission('catalog:read'), productController.listProducts);
  router.get('/products/:productId', requirePermission('catalog:read'), productController.getProduct);
  router.put('/products/:productId', requirePermission('catalog:write'), productController.updateProduct);
  router.delete('/products/:productId', requirePermission('catalog:delete'), productController.deleteProduct);

  // ==========================================
  // Categories
  // ==========================================
  router.post('/categories', requirePermission('catalog:write'), categoryController.createCategory);
  router.get('/categories', requirePermission('catalog:read'), categoryController.listCategories);
  router.get('/categories/:categoryId', requirePermission('catalog:read'), categoryController.getCategory);
  router.put('/categories/:categoryId', requirePermission('catalog:write'), categoryController.updateCategory);
  router.delete('/categories/:categoryId', requirePermission('catalog:delete'), categoryController.deleteCategory);

  // ==========================================
  // Field Definitions (Dynamic Schema)
  // ==========================================
  router.post('/fields', requirePermission('settings:write'), fieldDefinitionController.createFieldDefinition);
  router.get('/fields', requirePermission('settings:read'), fieldDefinitionController.listFieldDefinitions);
  router.delete('/fields/:fieldId', requirePermission('settings:write'), fieldDefinitionController.deleteFieldDefinition);

  return router;
}
