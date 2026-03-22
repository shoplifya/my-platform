import { Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthenticatedRequest, validateSchema } from '@saas-platform/shared';
import { CreateFieldDefinitionDto } from '../../application/dtos/catalog.dto';
import { ValidationError, NotFoundError, ForbiddenError } from '@saas-platform/shared/dist/middleware/error-handler';

/**
 * Controller for managing dynamic field definitions per store type.
 * This enables the extensible schema architecture where each store type
 * (restaurant, real_estate, ecommerce, etc.) can have custom fields
 * without hardcoding.
 */
export class FieldDefinitionController {
  constructor(private readonly prisma: PrismaClient) {}

  createFieldDefinition = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(CreateFieldDefinitionDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const storeType = req.tenant!.storeType;
      const data = validation.data!;

      // Check if field already exists
      const existing = await this.prisma.fieldDefinition.findUnique({
        where: {
          tenantId_entityType_fieldName: {
            tenantId,
            entityType: data.entityType,
            fieldName: data.fieldName,
          },
        },
      });

      if (existing) {
        throw new ValidationError(`Field '${data.fieldName}' already exists for ${data.entityType}`);
      }

      const field = await this.prisma.fieldDefinition.create({
        data: {
          tenantId,
          storeType,
          entityType: data.entityType,
          fieldName: data.fieldName,
          fieldLabel: data.fieldLabel,
          fieldType: data.fieldType,
          isRequired: data.isRequired,
          defaultValue: data.defaultValue,
          options: data.options || undefined,
          validation: data.validation || undefined,
          sortOrder: data.sortOrder,
          isSystem: false,
        },
      });

      res.status(201).json({ success: true, data: field });
    } catch (error) {
      next(error);
    }
  };

  listFieldDefinitions = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const entityType = req.query.entityType as string | undefined;

      const fields = await this.prisma.fieldDefinition.findMany({
        where: {
          tenantId,
          ...(entityType && { entityType }),
        },
        orderBy: { sortOrder: 'asc' },
      });

      res.json({ success: true, data: fields });
    } catch (error) {
      next(error);
    }
  };

  deleteFieldDefinition = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const { fieldId } = req.params;

      const field = await this.prisma.fieldDefinition.findFirst({
        where: { id: fieldId, tenantId },
      });

      if (!field) {
        throw new NotFoundError('Field definition');
      }

      if (field.isSystem) {
        throw new ForbiddenError('System fields cannot be deleted');
      }

      await this.prisma.fieldDefinition.delete({ where: { id: fieldId } });

      res.json({ success: true, data: { message: 'Field definition deleted' } });
    } catch (error) {
      next(error);
    }
  };
}
