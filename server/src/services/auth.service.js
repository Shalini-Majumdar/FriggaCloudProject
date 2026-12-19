import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { signToken, verifyToken } from '../utils/jwt.js';

const PASSWORD_HASH_COST = 10;
const DUMMY_HASH = bcrypt.hashSync('cartmates-dummy-password', PASSWORD_HASH_COST);

export async function register({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, PASSWORD_HASH_COST);

  let user;
  try {
    user = await User.create({ name, email, passwordHash });
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(409, 'EMAIL_TAKEN', 'Email is already registered');
    }
    throw err;
  }

  const token = signToken(user._id);
  return { user, token };
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const hashToCompare = user ? user.passwordHash : DUMMY_HASH;
  const matches = await bcrypt.compare(password, hashToCompare);

  if (!user || !matches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const token = signToken(user._id);
  return { user, token };
}

export async function verifyAccessToken(token) {
  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired token');
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired token');
  }

  return user;
}
