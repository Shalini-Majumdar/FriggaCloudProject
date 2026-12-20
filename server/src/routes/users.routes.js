import { Router } from 'express';
import * as usersController from '../controllers/users.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { searchUsersQuerySchema } from '../validators/users.validators.js';

const router = Router();

router.get(
  '/users',
  requireAuth,
  validate(searchUsersQuerySchema, 'query'),
  usersController.search
);

export default router;
