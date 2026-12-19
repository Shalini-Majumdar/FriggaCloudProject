import { Router } from 'express';
import * as productsController from '../controllers/products.controller.js';
import { validate } from '../middleware/validate.js';
import { listProductsQuerySchema } from '../validators/products.validators.js';
import { objectIdParams } from '../validators/common.validators.js';

const router = Router();

router.get('/products', validate(listProductsQuerySchema, 'query'), productsController.list);
router.get('/products/categories', productsController.categories);
router.get(
  '/products/:id',
  validate(objectIdParams(['id']), 'params'),
  productsController.getById
);

export default router;
