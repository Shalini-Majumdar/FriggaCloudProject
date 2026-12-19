import { Router } from 'express';
import * as cartItemsController from '../controllers/cartItems.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loadCart } from '../middleware/loadCart.js';
import { objectIdParams } from '../validators/common.validators.js';
import {
  addItemSchema,
  quantityDeltaSchema,
  expectedVersionOnlySchema,
  activityQuerySchema,
} from '../validators/cartItems.validators.js';

export function createCartItemsRoutes() {
  const router = Router();

  router.get(
    '/carts/:cartId/items',
    requireAuth,
    validate(objectIdParams(['cartId']), 'params'),
    loadCart,
    cartItemsController.listItems
  );

  router.post(
    '/carts/:cartId/items',
    requireAuth,
    validate(objectIdParams(['cartId']), 'params'),
    validate(addItemSchema),
    loadCart,
    cartItemsController.addItem
  );

  router.patch(
    '/carts/:cartId/items/:itemId/quantity',
    requireAuth,
    validate(objectIdParams(['cartId', 'itemId']), 'params'),
    validate(quantityDeltaSchema),
    loadCart,
    cartItemsController.changeQuantity
  );

  router.post(
    '/carts/:cartId/items/:itemId/approve',
    requireAuth,
    validate(objectIdParams(['cartId', 'itemId']), 'params'),
    validate(expectedVersionOnlySchema),
    loadCart,
    cartItemsController.approveItem
  );

  router.delete(
    '/carts/:cartId/items/:itemId',
    requireAuth,
    validate(objectIdParams(['cartId', 'itemId']), 'params'),
    validate(expectedVersionOnlySchema),
    loadCart,
    cartItemsController.removeItem
  );

  router.get(
    '/carts/:cartId/activity',
    requireAuth,
    validate(objectIdParams(['cartId']), 'params'),
    validate(activityQuerySchema, 'query'),
    loadCart,
    cartItemsController.listActivity
  );

  return router;
}
