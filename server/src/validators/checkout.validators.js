import { z } from 'zod';

export const checkoutSchema = z.object({
  expectedVersion: z.number().int().nonnegative(),
  idempotencyKey: z.string().min(1).max(100),
});

export const payOrderSchema = z.object({
  outcome: z.enum(['success', 'failure']),
});
