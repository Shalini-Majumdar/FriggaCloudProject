import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerSchema, loginSchema } from '../validators/auth.validators.js';

export function createAuthRoutes({ rateLimiter }) {
  const router = Router();

  router.post('/auth/register', rateLimiter, validate(registerSchema), authController.register);
  router.post('/auth/login', rateLimiter, validate(loginSchema), authController.login);
  router.get('/auth/me', requireAuth, authController.me);

  return router;
}
