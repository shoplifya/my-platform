import { Response, NextFunction } from 'express';
import { AuthenticatedRequest, validateSchema } from '@saas-platform/shared';
import { AddDomainDto } from '../../application/dtos/tenant.dto';
import { ManageDomainUseCase } from '../../application/use-cases/manage-domain.use-case';
import { ValidationError } from '@saas-platform/shared/dist/middleware/error-handler';

export class DomainController {
  constructor(private readonly manageDomainUseCase: ManageDomainUseCase) {}

  addDomain = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(AddDomainDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const result = await this.manageDomainUseCase.addDomain(tenantId, validation.data!);

      res.status(201).json({
        success: true,
        data: result,
        meta: {
          message: 'Domain added. Please configure the DNS records below to verify ownership.',
        },
      });
    } catch (error) {
      next(error);
    }
  };

  verifyDomain = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const { domainId } = req.params;

      const result = await this.manageDomainUseCase.verifyDomain(tenantId, domainId);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  removeDomain = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const { domainId } = req.params;

      await this.manageDomainUseCase.removeDomain(tenantId, domainId);

      res.json({
        success: true,
        data: { message: 'Domain removed successfully' },
      });
    } catch (error) {
      next(error);
    }
  };

  listDomains = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const domains = await this.manageDomainUseCase.listDomains(tenantId);

      res.json({
        success: true,
        data: domains,
      });
    } catch (error) {
      next(error);
    }
  };
}
