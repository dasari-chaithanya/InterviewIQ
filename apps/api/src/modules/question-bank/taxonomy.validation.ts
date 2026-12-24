import { z } from 'zod';

export const listRolesQuerySchema = z.object({
  search: z.string().max(100).optional(),
});

export const skillsByRoleQuerySchema = z.object({
  role: z.string().min(1).max(100),
});

export const topicsBySkillQuerySchema = z.object({
  skill: z.string().min(1).max(100),
});
