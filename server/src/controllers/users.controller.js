import * as usersService from '../services/users.service.js';

export async function search(req, res) {
  const users = await usersService.searchUsers({
    search: req.validated.query.search,
    excludeUserId: req.user._id,
  });
  res.status(200).json({ success: true, data: { users } });
}
