import { Response, NextFunction } from 'express';
import { AuthenticatedRequest, validateSchema } from '@saas-platform/shared';
import { CreateApiKeyDto } from '../../application/dtos/auth.dto';
import { ManageApiKeysUseCase } from '../../application/use-cases/manage-api-keys.use-case';
import { ValidationError } from '@saas-platform/shared/dist/middleware/error-handler';

export class ApiKeyController {
  constructor(private readonly manageApiKeysUseCase: ManageApiKeysUseCase) {}

  createApiKey = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(CreateApiKeyDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const result = await this.manageApiKeysUseCase.createApiKey(
        req.userId!,
        req.tenant!.tenantId,
        validation.data!,
        req.tenant!.storeType,
      );

      res.status(201).json({
        success: true,
        data: result,
        meta: {
          warning: 'Store this API key securely. It will not be shown again.',
        },
      });
    } catch (error) {
      next(error);
    }
  };

  listApiKeys = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const keys = await this.manageApiKeysUseCase.listApiKeys(
        req.userId!,
        req.tenant!.tenantId,
      );

      res.json({
        success: true,
        data: keys.map((k) => ({
          id: k.id,
          name: k.name,
          keyPrefix: k.keyPrefix,
          permissions: k.permissions,
          expiresAt: k.expiresAt,
          lastUsedAt: k.lastUsedAt,
          createdAt: k.createdAt,
        })),
      });
    } catch (error) {
      next(error);
    }
  };

  revokeApiKey = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.manageApiKeysUseCase.revokeApiKey(
        req.params.keyId,
        req.userId!,
        req.tenant!.tenantId,
      );

      res.json({
        success: true,
        data: { message: 'API key revoked successfully' },
      });
    } catch (error) {
      next(error);
    }
  };
}
