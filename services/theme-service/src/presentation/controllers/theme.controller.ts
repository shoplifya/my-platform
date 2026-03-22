import { Response, NextFunction } from 'express';
import { PrismaClient, Prisma } from '@prisma/client';
import { AuthenticatedRequest, validateSchema, KafkaProducer, KAFKA_TOPICS, logger } from '@saas-platform/shared';
import {
  ListThemesQueryDto,
  PurchaseThemeDto,
  ApplyThemeDto,
  CustomizeThemeDto,
} from '../../application/dtos/theme.dto';
import { S3StorageClient } from '../../infrastructure/storage/s3-client';
import { ValidationError, NotFoundError, AppError } from '@saas-platform/shared/dist/middleware/error-handler';

export class ThemeController {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly kafkaProducer: KafkaProducer,
    private readonly s3: S3StorageClient,
  ) {}

  /**
   * List available themes in the marketplace
   */
  listThemes = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(ListThemesQueryDto, req.query);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const query = validation.data!;
      const skip = (query.page - 1) * query.limit;

      const where: Prisma.ThemeWhereInput = {
        isActive: true,
        ...(query.category && { category: query.category }),
        ...(query.isFree !== undefined && { isFree: query.isFree }),
        ...(query.storeType && { supportedStoreTypes: { has: query.storeType } }),
        ...(query.search && {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' as Prisma.QueryMode } },
            { description: { contains: query.search, mode: 'insensitive' as Prisma.QueryMode } },
          ],
        }),
      };

      const [themes, total] = await Promise.all([
        this.prisma.theme.findMany({
          where,
          skip,
          take: query.limit,
          orderBy: { [query.sortBy]: query.sortOrder },
        }),
        this.prisma.theme.count({ where }),
      ]);

      res.json({
        success: true,
        data: themes,
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages: Math.ceil(total / query.limit),
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get theme details
   */
  getTheme = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { themeId } = req.params;

      const theme = await this.prisma.theme.findUnique({
        where: { id: themeId },
      });

      if (!theme) {
        throw new NotFoundError('Theme');
      }

      // Generate signed preview URL if needed
      const previewUrl = theme.previewUrl || await this.s3.getSignedDownloadUrl(
        `${theme.assetsPath}preview/index.html`,
      );

      res.json({
        success: true,
        data: {
          ...theme,
          previewUrl,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Purchase a theme
   */
  purchaseTheme = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(PurchaseThemeDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const userId = req.userId!;
      const { themeId, paymentMethod } = validation.data!;

      const theme = await this.prisma.theme.findUnique({
        where: { id: themeId },
      });

      if (!theme) {
        throw new NotFoundError('Theme');
      }

      // Check if already purchased
      const existingPurchase = await this.prisma.themePurchase.findUnique({
        where: { tenantId_themeId: { tenantId, themeId } },
      });

      if (existingPurchase) {
        throw new AppError('Theme already purchased', 409, 'ALREADY_PURCHASED');
      }

      // For free themes, complete immediately
      if (theme.isFree) {
        const purchase = await this.prisma.$transaction(async (tx) => {
          const p = await tx.themePurchase.create({
            data: {
              tenantId,
              themeId,
              userId,
              price: 0,
              currency: theme.currency,
              status: 'completed',
            },
          });

          // Increment download count
          await tx.theme.update({
            where: { id: themeId },
            data: { downloads: { increment: 1 } },
          });

          return p;
        });

        await this.kafkaProducer.publish(
          KAFKA_TOPICS.THEME_PURCHASED,
          { tenantId, themeId, themeName: theme.name, price: 0 },
          tenantId,
          userId,
        );

        res.status(201).json({
          success: true,
          data: { purchase, message: 'Theme acquired successfully' },
        });
        return;
      }

      // For paid themes, initiate payment via payment-service
      await this.kafkaProducer.publish(
        KAFKA_TOPICS.PAYMENT_COMPLETED, // This would normally be initiated differently
        {
          tenantId,
          themeId,
          amount: theme.price,
          currency: theme.currency,
          paymentMethod,
          type: 'theme_purchase',
        },
        tenantId,
        userId,
      );

      res.status(202).json({
        success: true,
        data: {
          message: 'Payment initiated. Theme will be available after payment confirmation.',
          themeId,
          price: theme.price,
          currency: theme.currency,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Apply (activate) a theme for the tenant
   */
  applyTheme = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(ApplyThemeDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const { themeId } = validation.data!;

      // Verify theme is purchased or free
      const theme = await this.prisma.theme.findUnique({ where: { id: themeId } });
      if (!theme) {
        throw new NotFoundError('Theme');
      }

      if (!theme.isFree) {
        const purchase = await this.prisma.themePurchase.findUnique({
          where: { tenantId_themeId: { tenantId, themeId } },
        });

        if (!purchase || purchase.status !== 'completed') {
          throw new AppError('Theme not purchased', 403, 'THEME_NOT_PURCHASED');
        }
      }

      await this.prisma.$transaction(async (tx) => {
        // Deactivate current active theme
        await tx.themeInstallation.updateMany({
          where: { tenantId, isActive: true },
          data: { isActive: false },
        });

        // Activate or create installation
        await tx.themeInstallation.upsert({
          where: { tenantId_themeId: { tenantId, themeId } },
          create: {
            tenantId,
            themeId,
            isActive: true,
            customConfig: theme.defaultConfig as Prisma.InputJsonValue,
            activatedAt: new Date(),
          },
          update: {
            isActive: true,
            activatedAt: new Date(),
          },
        });
      });

      await this.kafkaProducer.publish(
        KAFKA_TOPICS.THEME_APPLIED,
        { tenantId, themeId, themeName: theme.name },
        tenantId,
        req.userId,
      );

      logger.info('Theme applied', { tenantId, themeId });

      res.json({
        success: true,
        data: { message: 'Theme applied successfully', themeId },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Customize the active theme
   */
  customizeTheme = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(CustomizeThemeDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const { themeId, customConfig, customCss } = validation.data!;

      const installation = await this.prisma.themeInstallation.findUnique({
        where: { tenantId_themeId: { tenantId, themeId } },
      });

      if (!installation) {
        throw new NotFoundError('Theme installation');
      }

      const updated = await this.prisma.themeInstallation.update({
        where: { id: installation.id },
        data: {
          customConfig: customConfig as Prisma.InputJsonValue,
          ...(customCss !== undefined && { customCss }),
        },
      });

      await this.kafkaProducer.publish(
        KAFKA_TOPICS.THEME_CUSTOMIZED,
        { tenantId, themeId },
        tenantId,
        req.userId,
      );

      res.json({
        success: true,
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get the tenant's active theme
   */
  getActiveTheme = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;

      const installation = await this.prisma.themeInstallation.findFirst({
        where: { tenantId, isActive: true },
        include: { theme: true },
      });

      if (!installation) {
        res.json({
          success: true,
          data: null,
          meta: { message: 'No active theme' },
        });
        return;
      }

      res.json({
        success: true,
        data: installation,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * List tenant's purchased themes
   */
  getMyThemes = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;

      const purchases = await this.prisma.themePurchase.findMany({
        where: { tenantId, status: 'completed' },
        include: { theme: true },
      });

      const installations = await this.prisma.themeInstallation.findMany({
        where: { tenantId },
      });

      const themes = purchases.map((p) => ({
        ...p.theme,
        purchased: true,
        purchasedAt: p.createdAt,
        isInstalled: installations.some((i) => i.themeId === p.themeId),
        isActive: installations.some((i) => i.themeId === p.themeId && i.isActive),
      }));

      res.json({ success: true, data: themes });
    } catch (error) {
      next(error);
    }
  };
}
