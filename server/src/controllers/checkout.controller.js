import * as checkoutService from '../services/checkout.service.js';

export async function checkout(req, res) {
  const order = await checkoutService.checkout(req.cart, req.user._id, req.validated.body);
  res.status(201).json({ success: true, data: { order } });
}
