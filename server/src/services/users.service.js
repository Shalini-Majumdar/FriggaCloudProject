import { User } from '../models/User.js';
import { escapeRegExp } from '../utils/escapeRegExp.js';

const MAX_RESULTS = 10;

function maskEmail(email) {
  return `${email[0]}•••${email.slice(email.lastIndexOf('@'))}`;
}

// Emails only match in full: partial matches would let someone work out a
// hidden address one letter at a time.
export async function searchUsers({ search, excludeUserId }) {
  const pattern = new RegExp(escapeRegExp(search), 'i');

  const users = await User.find(
    {
      _id: { $ne: excludeUserId },
      $or: [{ name: pattern }, { email: search.toLowerCase() }],
    },
    'name email'
  )
    .sort({ name: 1, _id: 1 })
    .limit(MAX_RESULTS);

  return users.map(({ _id, name, email }) => ({ _id, name, maskedEmail: maskEmail(email) }));
}
