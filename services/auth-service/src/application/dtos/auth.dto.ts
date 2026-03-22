import { z } from 'zod';

export const RegisterDto = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  firstName: z.string().min(1, 'First name is required').max(50),
  lastName: z.string().min(1, 'Last name is required').max(50),
});

export const LoginDto = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
  tenantId: z.string().uuid().optional(),
});

export const RefreshTokenDto = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const InviteEmployeeDto = z.object({
  email: z.string().email('Invalid email address'),
  role: z.enum(['admin', 'manager', 'employee', 'viewer']),
  permissions: z.array(z.string()).optional(),
});

export const UpdateEmployeeRoleDto = z.object({
  role: z.enum(['admin', 'manager', 'employee', 'viewer']),
  permissions: z.array(z.string()).optional(),
});

export const CreateApiKeyDto = z.object({
  name: z.string().min(1).max(100),
  permissions: z.array(z.string()).optional(),
  expiresInDays: z.number().int().min(1).max(365).optional(),
});

export const ChangePasswordDto = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8)
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const EnableMfaDto = z.object({
  totpCode: z.string().length(6, 'TOTP code must be 6 digits'),
});

export type RegisterInput = z.infer<typeof RegisterDto>;
export type LoginInput = z.infer<typeof LoginDto>;
export type RefreshTokenInput = z.infer<typeof RefreshTokenDto>;
export type InviteEmployeeInput = z.infer<typeof InviteEmployeeDto>;
export type UpdateEmployeeRoleInput = z.infer<typeof UpdateEmployeeRoleDto>;
export type CreateApiKeyInput = z.infer<typeof CreateApiKeyDto>;
export type ChangePasswordInput = z.infer<typeof ChangePasswordDto>;
export type EnableMfaInput = z.infer<typeof EnableMfaDto>;
