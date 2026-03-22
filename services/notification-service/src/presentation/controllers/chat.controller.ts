import { Response, NextFunction } from 'express';
import { PrismaClient, Prisma } from '@prisma/client';
import { AuthenticatedRequest, validateSchema, logger } from '@saas-platform/shared';
import { CreateChatRoomDto, SendChatMessageDto } from '../../application/dtos/notification.dto';
import { SocketServer } from '../../infrastructure/websocket/socket-server';
import { ValidationError, NotFoundError, ForbiddenError } from '@saas-platform/shared/dist/middleware/error-handler';

export class ChatController {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly socketServer: SocketServer,
  ) {}

  /**
   * Create a new chat room
   */
  createRoom = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(CreateChatRoomDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const userId = req.userId!;
      const data = validation.data!;

      // Include the creator in participants
      const participants = [...new Set([userId, ...data.participantIds])];

      const room = await this.prisma.chatRoom.create({
        data: {
          tenantId,
          name: data.name || null,
          type: data.type,
          participants,
        },
      });

      // Notify participants via WebSocket
      for (const participantId of participants) {
        this.socketServer.sendToUser(participantId, 'chat:room-created', {
          roomId: room.id,
          name: room.name,
          type: room.type,
          participants,
        });
      }

      logger.info('Chat room created', { tenantId, roomId: room.id, type: data.type });

      res.status(201).json({ success: true, data: room });
    } catch (error) {
      next(error);
    }
  };

  /**
   * List user's chat rooms
   */
  listRooms = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const userId = req.userId!;

      const rooms = await this.prisma.chatRoom.findMany({
        where: {
          tenantId,
          isActive: true,
          participants: { has: userId },
        },
        orderBy: { updatedAt: 'desc' },
      });

      res.json({ success: true, data: rooms });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Send a message in a chat room
   */
  sendMessage = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validation = validateSchema(SendChatMessageDto, req.body);
      if (!validation.success) {
        throw new ValidationError('Validation failed', validation.errors);
      }

      const tenantId = req.tenant!.tenantId;
      const userId = req.userId!;
      const { roomId } = req.params;
      const data = validation.data!;

      // Verify room exists and user is a participant
      const room = await this.prisma.chatRoom.findFirst({
        where: { id: roomId, tenantId },
      });

      if (!room) {
        throw new NotFoundError('Chat room');
      }

      if (!(room.participants as string[]).includes(userId)) {
        throw new ForbiddenError('You are not a participant of this chat room');
      }

      const message = await this.prisma.chatMessage.create({
        data: {
          roomId,
          tenantId,
          senderId: userId,
          content: data.content,
          type: data.type,
          attachments: data.attachments || [],
        },
      });

      // Update room's last message
      await this.prisma.chatRoom.update({
        where: { id: roomId },
        data: {
          lastMessage: data.content.substring(0, 200),
          updatedAt: new Date(),
        },
      });

      // Broadcast to chat room via WebSocket
      this.socketServer.sendToChatRoom(roomId, 'chat:message', {
        roomId,
        messageId: message.id,
        senderId: userId,
        content: data.content,
        type: data.type,
        attachments: data.attachments,
        createdAt: message.createdAt,
      });

      res.status(201).json({ success: true, data: message });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get messages in a chat room
   */
  getMessages = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenant!.tenantId;
      const userId = req.userId!;
      const { roomId } = req.params;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;

      // Verify room access
      const room = await this.prisma.chatRoom.findFirst({
        where: { id: roomId, tenantId },
      });

      if (!room) {
        throw new NotFoundError('Chat room');
      }

      if (!(room.participants as string[]).includes(userId)) {
        throw new ForbiddenError('You are not a participant of this chat room');
      }

      const [messages, total] = await Promise.all([
        this.prisma.chatMessage.findMany({
          where: { roomId, tenantId, isDeleted: false },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.chatMessage.count({
          where: { roomId, tenantId, isDeleted: false },
        }),
      ]);

      res.json({
        success: true,
        data: messages.reverse(), // Return in chronological order
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    } catch (error) {
      next(error);
    }
  };
}
