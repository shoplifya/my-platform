import { Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthenticatedRequest, validateSchema, logger } from '@saas-platform/shared';
import { SendNotificationDto, UpdatePreferencesDto, RegisterPushDto } from '../../application/dtos/notification.dto';
import { SocketServer } from '../../infrastructure/websocket/socket-server';
import { ValidationError, NotFoundError } from '@saas-platform/shared/dist/middleware/error-handler';

export class NotificationController {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly socketServer: SocketServer,
  ) {}

  /**
   * Get user's notifications
   */
  getNotifications = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const userId = req.userId!;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const unreadOnly = req.query.unread === 'true';

      const where = {
        tenantId,
        userId,
        ...(unreadOnly && { isRead: false }),
      };

      const [notifications, total, unreadCount] = await Promise.all([
        this.prisma.notification.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.notification.count({ where }),
        this.prisma.notification.count({
          where: { tenantId, userId, isRead: false },
        }),
      ]);

      res.json({
        success: true,
        data: notifications,
        meta: { unreadCount },
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Mark notification as read
   */
  markAsRead = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { notificationId } = req.params;
      const userId = req.userId!;
      const tenantId = req.tenant!.tenantId;

      const notification = await this.prisma.notification.findFirst({
        where: { id: notificationId, userId, tenantId },
      });

      if (!notification) {
        throw new NotFoundError('Notification');
      }

      await this.prisma.notification.update({
        where: { id: notificationId },
        data: { isRead: true, readAt: new Date() },
      });

      res.json({ success: true, data: { message: 'Notification marked as read' } });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Mark all notifications as read
   */
  markAllAsRead = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId!;
      const tenantId = req.tenant!.tenantId;

      await this.prisma.notification.updateMany({
        where: { userId, tenantId, isRead: false },
        data: { isRead: true, readAt: new Date() },
      });

      res.json({ success: true, data: { message: 'All notifications marked as read' } });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Send a notification (internal/admin use)
   */
  sendNotification = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(SendNotificationDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const data = validation.data!;

      const notification = await this.prisma.notification.create({
        data: {
          tenantId,
          userId: data.userId,
          type: data.type,
          channel: data.channel,
          title: data.title,
          body: data.body,
          data: data.data || {},
          sentAt: new Date(),
        },
      });

      // Send real-time via WebSocket
      this.socketServer.sendToUser(data.userId, 'notification:new', {
        id: notification.id,
        type: data.type,
        title: data.title,
        body: data.body,
        data: data.data,
        createdAt: notification.createdAt,
      });

      logger.info('Notification sent', {
        tenantId,
        userId: data.userId,
        type: data.type,
        channel: data.channel,
      });

      res.status(201).json({ success: true, data: notification });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update notification preferences
   */
  updatePreferences = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(UpdatePreferencesDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const userId = req.userId!;

      // Upsert each preference
      for (const pref of validation.data!.preferences) {
        await this.prisma.notificationPreference.upsert({
          where: {
            tenantId_userId_channel_type: {
              tenantId,
              userId,
              channel: pref.channel,
              type: pref.type,
            },
          },
          create: {
            tenantId,
            userId,
            channel: pref.channel,
            type: pref.type,
            isEnabled: pref.isEnabled,
          },
          update: {
            isEnabled: pref.isEnabled,
          },
        });
      }

      res.json({ success: true, data: { message: 'Preferences updated' } });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Register push notification subscription
   */
  registerPush = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(RegisterPushDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const userId = req.userId!;
      const data = validation.data!;

      await this.prisma.pushSubscription.upsert({
        where: {
          tenantId_userId_platform: { tenantId, userId, platform: data.platform },
        },
        create: {
          tenantId,
          userId,
          platform: data.platform,
          token: data.token,
          deviceInfo: data.deviceInfo || {},
        },
        update: {
          token: data.token,
          deviceInfo: data.deviceInfo || {},
          isActive: true,
        },
      });

      res.json({ success: true, data: { message: 'Push subscription registered' } });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get online users in the tenant
   */
  getOnlineUsers = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const onlineUsers = await this.socketServer.getOnlineUsers(tenantId);

      res.json({ success: true, data: onlineUsers });
    } catch (error) {
      next(error);
    }
  };
}
