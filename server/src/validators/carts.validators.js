import mongoose from 'mongoose';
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

export const addMemberSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().optional(),
    userId: z
      .string()
      .refine(mongoose.isValidObjectId, { message: 'userId must be a valid id' })
      .optional(),
    expectedVersion: z.number().int().nonnegative(),
  })
  .refine((data) => (data.email === undefined) !== (data.userId === undefined), {
    message: 'Provide either email or userId',
    path: ['email'],
  });

export const removeMemberSchema = z.object({
  expectedVersion: z.number().int().nonnegative(),
});
