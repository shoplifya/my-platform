import { Router } from 'express';
import { NotificationController } from '../controllers/notification.controller';
import { ChatController } from '../controllers/chat.controller';
import { authMiddleware, requirePermission } from '@saas-platform/shared/dist/middleware/auth';
import { tenantIsolationMiddleware } from '@saas-platform/shared';

export function createNotificationRoutes(
  notificationController: NotificationController,
  chatController: ChatController,
): Router {
  const router = Router();

  router.use(authMiddleware());
  router.use(tenantIsolationMiddleware({ skipPaths: [] }));

  // ==========================================
  // Notifications
  // ==========================================
  router.get('/notifications', notificationController.getNotifications);
  router.put('/notifications/:notificationId/read', notificationController.markAsRead);
  router.put('/notifications/read-all', notificationController.markAllAsRead);
  router.post('/notifications/send', requirePermission('notification:write'), notificationController.sendNotification);

  // ==========================================
  // Preferences
  // ==========================================
  router.put('/preferences', notificationController.updatePreferences);

  // ==========================================
  // Push Subscriptions
  // ==========================================
  router.post('/push/register', notificationController.registerPush);

  // ==========================================
  // Online Users
  // ==========================================
  router.get('/online', notificationController.getOnlineUsers);

  // ==========================================
  // Chat
  // ==========================================
  router.post('/chat/rooms', chatController.createRoom);
  router.get('/chat/rooms', chatController.listRooms);
  router.post('/chat/rooms/:roomId/messages', chatController.sendMessage);
  router.get('/chat/rooms/:roomId/messages', chatController.getMessages);

  return router;
}
