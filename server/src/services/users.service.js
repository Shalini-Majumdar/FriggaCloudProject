import { User } from '../models/User.js';
import { escapeRegExp } from '../utils/escapeRegExp.js';

const MAX_RESULTS = 10;

export async function searchUsers({ search, excludeUserId }) {
  const pattern = new RegExp(escapeRegExp(search), 'i');

  return User.find(
    { _id: { $ne: excludeUserId }, $or: [{ name: pattern }, { email: pattern }] },
    'name email'
  )
    .sort({ name: 1, _id: 1 })
    .limit(MAX_RESULTS);
}
