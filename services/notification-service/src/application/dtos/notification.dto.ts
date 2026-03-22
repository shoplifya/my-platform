import { z } from 'zod';

export const SendNotificationDto = z.object({
  userId: z.string().uuid(),
  type: z.string().min(1).max(50),
  channel: z.enum(['in_app', 'email', 'sms', 'push']),
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(2000),
  data: z.record(z.unknown()).optional(),
});

export const CreateChatRoomDto = z.object({
  name: z.string().min(1).max(100).optional(),
  type: z.enum(['direct', 'group', 'support']),
  participantIds: z.array(z.string().uuid()).min(1),
});

export const SendChatMessageDto = z.object({
  content: z.string().min(1).max(5000),
  type: z.enum(['text', 'image', 'file', 'system']).default('text'),
  attachments: z.array(z.object({
    url: z.string().url(),
    name: z.string(),
    size: z.number(),
    type: z.string(),
  })).optional(),
});

export const UpdatePreferencesDto = z.object({
  preferences: z.array(z.object({
    channel: z.enum(['in_app', 'email', 'sms', 'push']),
    type: z.string(),
    isEnabled: z.boolean(),
  })),
});

export const RegisterPushDto = z.object({
  platform: z.enum(['web', 'ios', 'android']),
  token: z.string().min(1),
  deviceInfo: z.record(z.unknown()).optional(),
});

export type SendNotificationInput = z.infer<typeof SendNotificationDto>;
export type CreateChatRoomInput = z.infer<typeof CreateChatRoomDto>;
export type SendChatMessageInput = z.infer<typeof SendChatMessageDto>;
export type UpdatePreferencesInput = z.infer<typeof UpdatePreferencesDto>;
export type RegisterPushInput = z.infer<typeof RegisterPushDto>;
