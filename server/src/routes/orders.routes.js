import { Router } from 'express';
import * as ordersController from '../controllers/orders.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { objectIdParams } from '../validators/common.validators.js';
import { payOrderSchema } from '../validators/checkout.validators.js';

export function createOrdersRoutes() {
  const router = Router();

  router.post(
    '/orders/:orderId/pay',
    requireAuth,
    validate(objectIdParams(['orderId']), 'params'),
    validate(payOrderSchema),
    ordersController.pay
  );

  router.get('/orders', requireAuth, ordersController.listOrders);

  router.get(
    '/orders/:orderId',
    requireAuth,
    validate(objectIdParams(['orderId']), 'params'),
    ordersController.getOrder
  );

  return router;
}
