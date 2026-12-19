import * as authService from '../services/auth.service.js';

export async function register(req, res) {
  const { user, token } = await authService.register(req.validated.body);
  res.status(201).json({ success: true, data: { user, token } });
}

export async function login(req, res) {
  const { user, token } = await authService.login(req.validated.body);
  res.status(200).json({ success: true, data: { user, token } });
}

export async function me(req, res) {
  res.status(200).json({ success: true, data: { user: req.user } });
}
