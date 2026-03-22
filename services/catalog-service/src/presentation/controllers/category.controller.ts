import { Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthenticatedRequest, validateSchema, TenantCache } from '@saas-platform/shared';
import { CreateCategoryDto, UpdateCategoryDto } from '../../application/dtos/catalog.dto';
import { ValidationError, NotFoundError } from '@saas-platform/shared/dist/middleware/error-handler';

export class CategoryController {
  private cache: TenantCache;

  constructor(private readonly prisma: PrismaClient) {
    this.cache = new TenantCache(600); // 10 minute cache
  }

  createCategory = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(CreateCategoryDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const data = validation.data!;

      const existing = await this.prisma.category.findUnique({
        where: { tenantId_slug: { tenantId, slug: data.slug } },
      });

      if (existing) {
        throw new ValidationError('A category with this slug already exists');
      }

      const category = await this.prisma.category.create({
        data: {
          tenantId,
          name: data.name,
          slug: data.slug,
          description: data.description,
          parentId: data.parentId,
          image: data.image,
          sortOrder: data.sortOrder,
        },
      });

      await this.cache.invalidateResource(tenantId, 'categories');

      res.status(201).json({ success: true, data: category });
    } catch (error) {
      next(error);
    }
  };

  listCategories = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;

      const cached = await this.cache.get(tenantId, 'categories', 'all');
      if (cached) {
        res.json({ success: true, data: cached });
        return;
      }

      const categories = await this.prisma.category.findMany({
        where: { tenantId, isActive: true },
        include: { children: true },
        orderBy: { sortOrder: 'asc' },
      });

      // Build tree structure
      const rootCategories = categories.filter((c) => !c.parentId);

      await this.cache.set(tenantId, 'categories', 'all', rootCategories);

      res.json({ success: true, data: rootCategories });
    } catch (error) {
      next(error);
    }
  };

  getCategory = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const { categoryId } = req.params;

      const category = await this.prisma.category.findFirst({
        where: { id: categoryId, tenantId },
        include: {
          children: true,
          products: { include: { product: true } },
        },
      });

      if (!category) {
        throw new NotFoundError('Category');
      }

      res.json({ success: true, data: category });
    } catch (error) {
      next(error);
    }
  };

  updateCategory = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(UpdateCategoryDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const { categoryId } = req.params;

      const existing = await this.prisma.category.findFirst({
        where: { id: categoryId, tenantId },
      });

      if (!existing) {
        throw new NotFoundError('Category');
      }

      const updated = await this.prisma.category.update({
        where: { id: categoryId },
        data: validation.data!,
      });

      await this.cache.invalidateResource(tenantId, 'categories');

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  };

  deleteCategory = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const { categoryId } = req.params;

      const existing = await this.prisma.category.findFirst({
        where: { id: categoryId, tenantId },
      });

      if (!existing) {
        throw new NotFoundError('Category');
      }

      await this.prisma.category.delete({ where: { id: categoryId } });
      await this.cache.invalidateResource(tenantId, 'categories');

      res.json({ success: true, data: { message: 'Category deleted' } });
    } catch (error) {
      next(error);
    }
  };
}
