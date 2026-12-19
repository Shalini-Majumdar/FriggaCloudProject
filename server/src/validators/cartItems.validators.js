import { z } from 'zod';
import mongoose from 'mongoose';

export const addItemSchema = z.object({
  productId: z.string().refine(mongoose.isValidObjectId, { message: 'productId must be a valid id' }),
  quantity: z.number().int().min(1),
  expectedVersion: z.number().int().nonnegative(),
});

export const quantityDeltaSchema = z.object({
  delta: z.union([z.literal(1), z.literal(-1)]),
  expectedVersion: z.number().int().nonnegative(),
});

export const expectedVersionOnlySchema = z.object({
  expectedVersion: z.number().int().nonnegative(),
});

export const activityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
