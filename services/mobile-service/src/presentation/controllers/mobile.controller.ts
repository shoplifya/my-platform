import { Response, NextFunction } from 'express';
import { PrismaClient, Prisma } from '@prisma/client';
import { AuthenticatedRequest, validateSchema, KafkaProducer, KAFKA_TOPICS, logger } from '@saas-platform/shared';
import {
  CreateMobileAppDto,
  UpdateMobileAppDto,
  TriggerBuildDto,
  SubmitToStoreDto,
} from '../../application/dtos/mobile.dto';
import { ExpoBuilder } from '../../infrastructure/builders/expo-builder';
import { ValidationError, NotFoundError, AppError } from '@saas-platform/shared/dist/middleware/error-handler';

export class MobileController {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly kafkaProducer: KafkaProducer,
    private readonly expoBuilder: ExpoBuilder,
  ) {}

  /**
   * Create a new mobile app configuration
   */
  createApp = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(CreateMobileAppDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const storeType = req.tenant!.storeType;
      const data = validation.data!;

      // Check if app already exists for this tenant/platform
      const existing = await this.prisma.mobileApp.findFirst({
        where: {
          tenantId,
          platform: data.platform,
        },
      });

      if (existing) {
        throw new AppError(`A ${data.platform} app already exists for this tenant`, 409, 'APP_EXISTS');
      }

      // Generate Expo config
      const expoConfig = this.expoBuilder.generateExpoConfig({
        appName: data.appName,
        bundleId: data.bundleId,
        platform: data.platform === 'both' ? 'ios' : data.platform,
        version: '1.0.0',
        buildNumber: 1,
        branding: data.branding,
        features: data.features,
        storeType,
        apiBaseUrl: `https://api.platform.com/v1/${tenantId}`,
      });

      // Generate app structure
      const appStructure = this.expoBuilder.generateAppStructure(storeType, data.features);

      const app = await this.prisma.mobileApp.create({
        data: {
          tenantId,
          appName: data.appName,
          bundleId: data.bundleId,
          platform: data.platform,
          version: '1.0.0',
          buildNumber: 1,
          status: 'configured',
          config: expoConfig as unknown as Prisma.InputJsonValue,
          branding: data.branding as unknown as Prisma.InputJsonValue,
          features: data.features as unknown as Prisma.InputJsonValue,
          deepLinks: data.deepLinks as unknown as Prisma.InputJsonValue,
        },
      });

      logger.info('Mobile app created', { tenantId, appId: app.id, platform: data.platform });

      res.status(201).json({
        success: true,
        data: {
          app,
          expoConfig,
          generatedFiles: Object.keys(appStructure),
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get mobile app configuration
   */
  getApp = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const { appId } = req.params;

      const app = await this.prisma.mobileApp.findFirst({
        where: { id: appId, tenantId },
        include: {
          builds: { orderBy: { createdAt: 'desc' }, take: 5 },
          submissions: { orderBy: { createdAt: 'desc' }, take: 5 },
        },
      });

      if (!app) {
        throw new NotFoundError('Mobile app');
      }

      res.json({ success: true, data: app });
    } catch (error) {
      next(error);
    }
  };

  /**
   * List tenant's mobile apps
   */
  listApps = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;

      const apps = await this.prisma.mobileApp.findMany({
        where: { tenantId },
        include: {
          builds: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
        orderBy: { createdAt: 'desc' },
      });

      res.json({ success: true, data: apps });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update mobile app configuration
   */
  updateApp = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(UpdateMobileAppDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const { appId } = req.params;

      const app = await this.prisma.mobileApp.findFirst({
        where: { id: appId, tenantId },
      });

      if (!app) {
        throw new NotFoundError('Mobile app');
      }

      const updateData: Record<string, unknown> = {};
      if (validation.data!.appName) updateData.appName = validation.data!.appName;
      if (validation.data!.branding) updateData.branding = validation.data!.branding;
      if (validation.data!.features) updateData.features = validation.data!.features;
      if (validation.data!.pushConfig) updateData.pushConfig = validation.data!.pushConfig;

      const updated = await this.prisma.mobileApp.update({
        where: { id: appId },
        data: updateData,
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Trigger a new build
   */
  triggerBuild = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(TriggerBuildDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const { appId } = req.params;
      const data = validation.data!;

      const app = await this.prisma.mobileApp.findFirst({
        where: { id: appId, tenantId },
      });

      if (!app) {
        throw new NotFoundError('Mobile app');
      }

      // Create build record
      const buildNumber = app.buildNumber + 1;
      const build = await this.prisma.appBuild.create({
        data: {
          appId,
          tenantId,
          version: data.version,
          buildNumber,
          platform: data.platform,
          status: 'queued',
          config: app.config as Prisma.InputJsonValue,
          startedAt: new Date(),
        },
      });

      // Update app version
      await this.prisma.mobileApp.update({
        where: { id: appId },
        data: {
          version: data.version,
          buildNumber,
          status: 'building',
        },
      });

      // Trigger build via Expo
      const buildResult = await this.expoBuilder.triggerBuild({
        appName: app.appName,
        bundleId: app.bundleId,
        platform: data.platform,
        version: data.version,
        buildNumber,
        branding: app.branding as Record<string, string>,
        features: app.features as Record<string, boolean>,
        storeType: req.tenant!.storeType,
        apiBaseUrl: `https://api.platform.com/v1/${tenantId}`,
      });

      // Publish event
      await this.kafkaProducer.publish(
        KAFKA_TOPICS.MOBILE_BUILD_REQUESTED,
        {
          tenantId,
          appId,
          buildId: build.id,
          platform: data.platform,
          version: data.version,
        },
        tenantId,
        req.userId,
      );

      logger.info('Build triggered', {
        tenantId,
        appId,
        buildId: build.id,
        platform: data.platform,
      });

      res.status(202).json({
        success: true,
        data: {
          build,
          buildResult,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get build status
   */
  getBuildStatus = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const { appId, buildId } = req.params;

      const build = await this.prisma.appBuild.findFirst({
        where: { id: buildId, appId, tenantId },
      });

      if (!build) {
        throw new NotFoundError('Build');
      }

      res.json({ success: true, data: build });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Submit app to store
   */
  submitToStore = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(SubmitToStoreDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const { appId } = req.params;
      const data = validation.data!;

      const app = await this.prisma.mobileApp.findFirst({
        where: { id: appId, tenantId },
      });

      if (!app) {
        throw new NotFoundError('Mobile app');
      }

      // Check for a completed build
      const completedBuild = await this.prisma.appBuild.findFirst({
        where: {
          appId,
          tenantId,
          version: data.version,
          status: 'completed',
        },
        orderBy: { createdAt: 'desc' },
      });

      if (!completedBuild) {
        throw new AppError(
          'No completed build found for this version. Please build first.',
          400,
          'NO_COMPLETED_BUILD',
        );
      }

      const submission = await this.prisma.storeSubmission.create({
        data: {
          appId,
          tenantId,
          store: data.store,
          version: data.version,
          status: 'pending',
          submittedAt: new Date(),
          reviewNotes: data.reviewNotes,
        },
      });

      logger.info('Store submission created', {
        tenantId,
        appId,
        store: data.store,
        version: data.version,
      });

      res.status(202).json({
        success: true,
        data: {
          submission,
          message: `App submitted to ${data.store}. Review typically takes 1-3 business days.`,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get available app templates
   */
  getTemplates = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const storeType = req.query.storeType as string | undefined;

      const templates = await this.prisma.appTemplate.findMany({
        where: {
          isActive: true,
          ...(storeType && { storeType }),
        },
        orderBy: { name: 'asc' },
      });

      res.json({ success: true, data: templates });
    } catch (error) {
      next(error);
    }
  };
}
