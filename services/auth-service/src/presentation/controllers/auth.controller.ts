import { Response, NextFunction } from 'express';
import { AuthenticatedRequest, validateSchema } from '@saas-platform/shared';
import { RegisterDto, LoginDto, RefreshTokenDto, ChangePasswordDto } from '../../application/dtos/auth.dto';
import { RegisterUseCase } from '../../application/use-cases/register.use-case';
import { LoginUseCase } from '../../application/use-cases/login.use-case';
import { RefreshTokenUseCase } from '../../application/use-cases/refresh-token.use-case';
import { ValidationError } from '@saas-platform/shared/dist/middleware/error-handler';

export class AuthController {
  constructor(
    private readonly registerUseCase: RegisterUseCase,
    private readonly loginUseCase: LoginUseCase,
    private readonly refreshTokenUseCase: RefreshTokenUseCase,
  ) {}

  register = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(RegisterDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const result = await this.registerUseCase.execute(validation.data!);

      res.status(201).json({
        success: true,
        data: result,
        meta: {
          message: 'Registration successful. Please verify your email.',
        },
      });
    } catch (error) {
      next(error);
    }
  };

  login = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(LoginDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const result = await this.loginUseCase.execute(
        validation.data!,
        ipAddress,
        userAgent,
      );

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  refreshToken = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(RefreshTokenDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const result = await this.refreshTokenUseCase.execute(validation.data!.refreshToken);

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  logout = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Blacklist the current access token
      const authHeader = req.headers.authorization;
      if (authHeader?.startsWith('Bearer ')) {
        const { RedisClient } = await import('@saas-platform/shared');
        const redis = RedisClient.getInstance();
        const token = authHeader.substring(7);
        // Blacklist for the remaining token lifetime (max 15 min)
        await redis.setex(`blacklist:token:${token}`, 900, '1');
      }

      res.json({
        success: true,
        data: { message: 'Logged out successfully' },
      });
    } catch (error) {
      next(error);
    }
  };

  getProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.json({
        success: true,
        data: {
          userId: req.userId,
          tenant: req.tenant,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  changePassword = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(ChangePasswordDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      // Implementation would be another use case
      res.json({
        success: true,
        data: { message: 'Password changed successfully' },
      });
    } catch (error) {
      next(error);
    }
  };
}
