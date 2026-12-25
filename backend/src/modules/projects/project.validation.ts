import { z } from 'zod';

export const projectListQuerySchema = z.object({
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional().default(''),
  startDate: z.coerce.date(),
  deadline: z.coerce.date(),
  memberIds: z.array(z.string()).optional().default([]),
});

export const updateProjectSchema = z.object({
  version: z.number().int().min(1),
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  startDate: z.coerce.date().optional(),
  deadline: z.coerce.date().optional(),
});

export const assignMembersSchema = z.object({
  version: z.number().int().min(1),
  memberIds: z.array(z.string()).min(1),
});

export const deleteProjectSchema = z.object({
  version: z.number().int().min(1),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type AssignMembersInput = z.infer<typeof assignMembersSchema>;
