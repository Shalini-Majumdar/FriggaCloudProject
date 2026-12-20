import { Cart } from '../models/Cart.js';
import { Order } from '../models/Order.js';
import { AppError } from '../utils/AppError.js';
import { getCartForMember } from './carts.service.js';

export async function listOrders(userId) {
  const carts = await Cart.find({ 'members.userId': userId }, '_id');
  const cartIds = carts.map((cart) => cart._id);
  return Order.find({ cartId: { $in: cartIds } }).sort({ createdAt: -1 });
}

export async function getOrder(orderId, userId) {
  const order = await Order.findById(orderId).populate('items.addedBy', 'name');
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }

  // Same 404 non-members get everywhere else: a non-member can't tell an
  // order they can't see from one that doesn't exist.
  await getCartForMember(order.cartId, userId);

  return order;
}
