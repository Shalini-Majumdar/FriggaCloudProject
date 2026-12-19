import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../services/auth.service.js';

export async function requireAuth(req, res, next) {
  const header = req.get('Authorization') ?? '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Missing or malformed token');
  }

  req.user = await verifyAccessToken(token);
  next();
}
