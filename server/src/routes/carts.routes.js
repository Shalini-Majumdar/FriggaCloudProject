import { Router } from 'express';
import * as cartsController from '../controllers/carts.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loadCart } from '../middleware/loadCart.js';
import { objectIdParams } from '../validators/common.validators.js';
import {
  createCartSchema,
  renameCartSchema,
  addMemberSchema,
  removeMemberSchema,
} from '../validators/carts.validators.js';

export function createCartRoutes() {
  const router = Router();

  router.post('/carts', requireAuth, validate(createCartSchema), cartsController.create);

  router.get('/carts', requireAuth, cartsController.listMine);

  router.get(
    '/carts/:cartId',
    requireAuth,
    validate(objectIdParams(['cartId']), 'params'),
    loadCart,
    cartsController.getById
  );

  router.patch(
    '/carts/:cartId',
    requireAuth,
    validate(objectIdParams(['cartId']), 'params'),
    validate(renameCartSchema),
    loadCart,
    cartsController.rename
  );

  router.delete(
    '/carts/:cartId',
    requireAuth,
    validate(objectIdParams(['cartId']), 'params'),
    loadCart,
    cartsController.remove
  );

  router.post(
    '/carts/:cartId/members',
    requireAuth,
    validate(objectIdParams(['cartId']), 'params'),
    validate(addMemberSchema),
    loadCart,
    cartsController.addMember
  );

  router.delete(
    '/carts/:cartId/members/:userId',
    requireAuth,
    validate(objectIdParams(['cartId', 'userId']), 'params'),
    validate(removeMemberSchema),
    loadCart,
    cartsController.removeMember
  );

  return router;
}
