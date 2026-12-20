import { Router } from 'express';
import * as checkoutController from '../controllers/checkout.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loadCart } from '../middleware/loadCart.js';
import { objectIdParams } from '../validators/common.validators.js';
import { checkoutSchema } from '../validators/checkout.validators.js';

export function createCheckoutRoutes() {
  const router = Router();

  router.post(
    '/carts/:cartId/checkout',
    requireAuth,
    validate(objectIdParams(['cartId']), 'params'),
    validate(checkoutSchema),
    loadCart,
    checkoutController.checkout
  );

  return router;
}
