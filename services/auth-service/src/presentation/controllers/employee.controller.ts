import { Response, NextFunction } from 'express';
import { AuthenticatedRequest, validateSchema } from '@saas-platform/shared';
import { InviteEmployeeDto, UpdateEmployeeRoleDto } from '../../application/dtos/auth.dto';
import { IUserRepository } from '../../domain/repositories/user.repository';
import { KafkaProducer, KAFKA_TOPICS, logger } from '@saas-platform/shared';
import { ValidationError, NotFoundError, ForbiddenError } from '@saas-platform/shared/dist/middleware/error-handler';

export class EmployeeController {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly kafkaProducer: KafkaProducer,
  ) {}

  inviteEmployee = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(InviteEmployeeDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const { email, role } = validation.data!;
      const tenantId = req.tenant!.tenantId;
      const invitedBy = req.userId!;

      // Check if user exists
      let user = await this.userRepository.findByEmail(email);

      if (user) {
        // Check if already a member
        const membership = await this.userRepository.getTenantMembership(user.id, tenantId);
        if (membership) {
          throw new ValidationError('User is already a member of this tenant');
        }

        // Add to tenant directly
        await this.userRepository.addToTenant({
          userId: user.id,
          tenantId,
          role,
          permissions: validation.data!.permissions || [],
          invitedBy,
          invitedAt: new Date(),
          acceptedAt: new Date(),
          isActive: true,
        });
      }

      // Publish invitation event
      await this.kafkaProducer.publish(
        KAFKA_TOPICS.NOTIFICATION_EMAIL,
        {
          type: 'employee_invitation',
          email,
          tenantId,
          role,
          invitedBy,
        },
        tenantId,
        invitedBy,
      );

      logger.info('Employee invited', { tenantId, email, role });

      res.status(201).json({
        success: true,
        data: {
          message: user
            ? 'Employee added to tenant'
            : 'Invitation sent to employee email',
          email,
          role,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  listEmployees = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const members = await this.userRepository.getTenantMembers(tenantId);

      res.json({
        success: true,
        data: members.map((m) => ({
          id: m.id,
          userId: m.userId,
          role: m.role,
          permissions: m.permissions,
          invitedAt: m.invitedAt,
          acceptedAt: m.acceptedAt,
          isActive: m.isActive,
        })),
      });
    } catch (error) {
      next(error);
    }
  };

  updateEmployeeRole = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(UpdateEmployeeRoleDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const { memberId } = req.params;
      const tenantId = req.tenant!.tenantId;

      const members = await this.userRepository.getTenantMembers(tenantId);
      const member = members.find((m) => m.id === memberId);

      if (!member) {
        throw new NotFoundError('Employee');
      }

      // Prevent changing owner's role
      if (member.role === 'owner') {
        throw new ForbiddenError('Cannot change the owner\'s role');
      }

      const updated = await this.userRepository.updateTenantMembership(memberId, {
        role: validation.data!.role,
        permissions: validation.data!.permissions || member.permissions,
      });

      res.json({
        success: true,
        data: {
          id: updated.id,
          role: updated.role,
          permissions: updated.permissions,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  removeEmployee = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { memberId } = req.params;
      const tenantId = req.tenant!.tenantId;

      const members = await this.userRepository.getTenantMembers(tenantId);
      const member = members.find((m) => m.id === memberId);

      if (!member) {
        throw new NotFoundError('Employee');
      }

      if (member.role === 'owner') {
        throw new ForbiddenError('Cannot remove the owner');
      }

      await this.userRepository.removeFromTenant(member.userId, tenantId);

      // Publish event
      await this.kafkaProducer.publish(
        KAFKA_TOPICS.NOTIFICATION_SEND,
        {
          type: 'employee_removed',
          userId: member.userId,
          tenantId,
        },
        tenantId,
        req.userId,
      );

      res.json({
        success: true,
        data: { message: 'Employee removed successfully' },
      });
    } catch (error) {
      next(error);
    }
  };
}
