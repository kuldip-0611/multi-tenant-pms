import { z } from 'zod';
import { USER_ROLES, USER_STATUSES } from '../../types/auth';

const passwordSchema = z
  .string()
  .min(8)
  .max(72)
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[0-9]/, 'Password must include a number');

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: passwordSchema,
  role: z.enum(USER_ROLES),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
});

export const updateRoleSchema = z.object({
  role: z.enum(USER_ROLES),
});

export const updateStatusSchema = z.object({
  status: z.enum(USER_STATUSES),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;
