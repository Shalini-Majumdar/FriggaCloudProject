import { z } from 'zod';
import mongoose from 'mongoose';

export function objectIdParams(names) {
  const shape = {};
  for (const name of names) {
    shape[name] = z.string().refine(mongoose.isValidObjectId, {
      message: `${name} must be a valid id`,
    });
  }
  return z.object(shape);
}
