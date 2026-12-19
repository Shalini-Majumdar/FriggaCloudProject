import jwt from 'jsonwebtoken';
import { loadEnv } from '../config/env.js';

function getSecret() {
  return loadEnv().JWT_SECRET;
}

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, getSecret(), {
    expiresIn: '7d',
    algorithm: 'HS256',
  });
}

export function verifyToken(token) {
  return jwt.verify(token, getSecret(), { algorithms: ['HS256'] });
}
