import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { RedisClient, logger } from '@saas-platform/shared';
import { config } from '../../config';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  tenantId?: string;
}

/**
 * WebSocket server with per-tenant isolation.
 * Each tenant gets its own room for broadcasting.
 * Users are tracked in Redis for cross-instance messaging.
 */
export class SocketServer {
  private io: Server;

  constructor(httpServer: HttpServer) {
    this.io = new Server(httpServer, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST'],
      },
      path: '/ws',
    });

    this.setupMiddleware();
    this.setupHandlers();
  }

  private setupMiddleware(): void {
    // JWT authentication middleware for WebSocket
    this.io.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.query.token;

        if (!token) {
          return next(new Error('Authentication required'));
        }

        const decoded = jwt.verify(token as string, config.jwt.secret) as {
          userId: string;
          tenantId: string;
        };

        socket.userId = decoded.userId;
        socket.tenantId = decoded.tenantId;

        next();
      } catch {
        next(new Error('Invalid token'));
      }
    });
  }

  private setupHandlers(): void {
    this.io.on('connection', async (socket: AuthenticatedSocket) => {
      const { userId, tenantId } = socket;

      if (!userId || !tenantId) {
        socket.disconnect();
        return;
      }

      logger.info('WebSocket client connected', { userId, tenantId, socketId: socket.id });

      // Join tenant room for tenant-scoped broadcasts
      socket.join(`tenant:${tenantId}`);
      // Join user-specific room for direct messages
      socket.join(`user:${userId}`);

      // Track online users in Redis
      const redis = RedisClient.getInstance();
      await redis.sadd(`online:${tenantId}`, userId);

      // Notify tenant members
      socket.to(`tenant:${tenantId}`).emit('user:online', { userId });

      // ==========================================
      // Chat Handlers
      // ==========================================

      socket.on('chat:join', (data: { roomId: string }) => {
        socket.join(`chat:${data.roomId}`);
        logger.debug('User joined chat room', { userId, roomId: data.roomId });
      });

      socket.on('chat:leave', (data: { roomId: string }) => {
        socket.leave(`chat:${data.roomId}`);
      });

      socket.on('chat:message', (data: {
        roomId: string;
        content: string;
        type?: string;
      }) => {
        const message = {
          senderId: userId,
          tenantId,
          content: data.content,
          type: data.type || 'text',
          timestamp: new Date().toISOString(),
        };

        // Broadcast to room (excluding sender)
        socket.to(`chat:${data.roomId}`).emit('chat:message', {
          roomId: data.roomId,
          ...message,
        });
      });

      socket.on('chat:typing', (data: { roomId: string }) => {
        socket.to(`chat:${data.roomId}`).emit('chat:typing', {
          roomId: data.roomId,
          userId,
        });
      });

      socket.on('chat:stop-typing', (data: { roomId: string }) => {
        socket.to(`chat:${data.roomId}`).emit('chat:stop-typing', {
          roomId: data.roomId,
          userId,
        });
      });

      // ==========================================
      // Notification Handlers
      // ==========================================

      socket.on('notification:read', (data: { notificationId: string }) => {
        // Mark notification as read (handled by controller)
        logger.debug('Notification marked as read', { userId, notificationId: data.notificationId });
      });

      // ==========================================
      // Disconnect Handler
      // ==========================================

      socket.on('disconnect', async () => {
        logger.info('WebSocket client disconnected', { userId, tenantId, socketId: socket.id });

        await redis.srem(`online:${tenantId}`, userId);
        socket.to(`tenant:${tenantId}`).emit('user:offline', { userId });
      });
    });
  }

  /**
   * Send a notification to a specific user
   */
  sendToUser(userId: string, event: string, data: unknown): void {
    this.io.to(`user:${userId}`).emit(event, data);
  }

  /**
   * Broadcast to all users in a tenant
   */
  broadcastToTenant(tenantId: string, event: string, data: unknown): void {
    this.io.to(`tenant:${tenantId}`).emit(event, data);
  }

  /**
   * Send a message to a chat room
   */
  sendToChatRoom(roomId: string, event: string, data: unknown): void {
    this.io.to(`chat:${roomId}`).emit(event, data);
  }

  /**
   * Get online users for a tenant
   */
  async getOnlineUsers(tenantId: string): Promise<string[]> {
    const redis = RedisClient.getInstance();
    return redis.smembers(`online:${tenantId}`);
  }
}
