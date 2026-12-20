import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import healthRoutes from './routes/health.routes.js';
import { createAuthRoutes } from './routes/auth.routes.js';
import usersRoutes from './routes/users.routes.js';
import productsRoutes from './routes/products.routes.js';
import { createCartRoutes } from './routes/carts.routes.js';
import { createCartItemsRoutes } from './routes/cartItems.routes.js';
import { createCheckoutRoutes } from './routes/checkout.routes.js';
import { createOrdersRoutes } from './routes/orders.routes.js';
import { createRateLimiter, noRateLimit } from './middleware/rateLimiter.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

export function createApp({ clientOrigin, rateLimit = false, trustProxyHops = 0 }) {
  const app = express();
  app.set('trust proxy', trustProxyHops);

  app.use(helmet());
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: '100kb' }));

  const rateLimiter = rateLimit ? createRateLimiter(rateLimit) : noRateLimit;

  app.use('/api', healthRoutes);
  app.use('/api', createAuthRoutes({ rateLimiter }));
  app.use('/api', usersRoutes);
  app.use('/api', productsRoutes);
  app.use('/api', createCartRoutes());
  app.use('/api', createCartItemsRoutes());
  app.use('/api', createCheckoutRoutes());
  app.use('/api', createOrdersRoutes());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
