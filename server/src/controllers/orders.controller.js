import * as ordersService from '../services/orders.service.js';
import * as checkoutService from '../services/checkout.service.js';

export async function pay(req, res) {
  const order = await checkoutService.payOrder(
    req.validated.params.orderId,
    req.user._id,
    req.validated.body
  );
  res.status(200).json({ success: true, data: { order } });
}

export async function listOrders(req, res) {
  const orders = await ordersService.listOrders(req.user._id);
  res.status(200).json({ success: true, data: { orders } });
}

export async function getOrder(req, res) {
  const order = await ordersService.getOrder(req.validated.params.orderId, req.user._id);
  res.status(200).json({ success: true, data: { order } });
}
