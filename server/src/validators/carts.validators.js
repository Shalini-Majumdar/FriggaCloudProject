import { z } from 'zod';

export const createCartSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
});

export const renameCartSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(500).optional(),
    expectedVersion: z.number().int().nonnegative(),
  })
  .refine((data) => data.name !== undefined || data.description !== undefined, {
    message: 'At least one of name or description must be provided',
    path: ['name'],
  });

export const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  expectedVersion: z.number().int().nonnegative(),
});

export const removeMemberSchema = z.object({
  expectedVersion: z.number().int().nonnegative(),
});
