import { Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthenticatedRequest, validateSchema } from '@saas-platform/shared';
import {
  CreateTenantDto,
  UpdateTenantDto,
  UpdateStoreConfigDto,
  UpdateAnalyticsDto,
} from '../../application/dtos/tenant.dto';
import { CreateTenantUseCase } from '../../application/use-cases/create-tenant.use-case';
import { ValidationError, NotFoundError } from '@saas-platform/shared/dist/middleware/error-handler';

export class TenantController {
  constructor(
    private readonly createTenantUseCase: CreateTenantUseCase,
    private readonly prisma: PrismaClient,
  ) {}

  createTenant = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(CreateTenantDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const result = await this.createTenantUseCase.execute(validation.data!, req.userId!);

      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  getTenant = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
        include: {
          domains: true,
          storeConfig: true,
          analytics: true,
          subscriptionRef: true,
        },
      });

      if (!tenant) {
        throw new NotFoundError('Tenant');
      }

      res.json({
        success: true,
        data: tenant,
      });
    } catch (error) {
      next(error);
    }
  };

  updateTenant = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(UpdateTenantDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const updated = await this.prisma.tenant.update({
        where: { id: tenantId },
        data: validation.data!,
      });

      res.json({
        success: true,
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  };

  updateStoreConfig = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(UpdateStoreConfigDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const updated = await this.prisma.storeConfig.update({
        where: { tenantId },
        data: validation.data!,
      });

      res.json({
        success: true,
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  };

  updateAnalytics = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(UpdateAnalyticsDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const updated = await this.prisma.analyticsConfig.update({
        where: { tenantId },
        data: validation.data!,
      });

      res.json({
        success: true,
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  };

  getUserTenants = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;
      const tenants = await this.prisma.tenant.findMany({
        where: { ownerId: userId },
        include: {
          subscriptionRef: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      res.json({
        success: true,
        data: tenants,
      });
    } catch (error) {
      next(error);
    }
  };
}
