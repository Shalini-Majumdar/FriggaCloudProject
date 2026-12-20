import mongoose from 'mongoose';
import { Cart } from '../models/Cart.js';
import { CartItem } from '../models/CartItem.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { Activity } from '../models/Activity.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { emitCartUpdated, emitActivityCreated } from '../realtime/notifier.js';

const CHECKOUT_LOCK_MS = 5 * 60 * 1000;

function cartSnapshot(cart) {
  return { version: cart.version, status: cart.status, checkoutLock: cart.checkoutLock };
}

export async function checkout(cart, userId, { expectedVersion, idempotencyKey }) {
  const existing = await Order.findOne({ idempotencyKey });
  if (existing) {
    return existing;
  }

  const session = await mongoose.startSession();
  let order;
  let activity;
  let updatedCart;

  try {
    await session.withTransaction(async () => {
      const now = new Date();
      const before = await Cart.findById(cart._id).session(session);

      if (!before) {
        throw new AppError(404, 'NOT_FOUND', 'Cart not found');
      }

      const isTakeoverAttempt = before.status === 'checking_out';

      updatedCart = await Cart.findOneAndUpdate(
        {
          _id: cart._id,
          version: expectedVersion,
          $or: [
            { status: 'open' },
            { status: 'checking_out', 'checkoutLock.expiresAt': { $lte: now } },
          ],
        },
        {
          $set: {
            status: 'checking_out',
            checkoutLock: { userId, expiresAt: new Date(now.getTime() + CHECKOUT_LOCK_MS) },
          },
          $inc: { version: 1 },
        },
        { new: true, session }
      );

      if (!updatedCart) {
        // Checked in this order deliberately: if the cart is currently
        // checking_out with a still-live lock, "someone else is checking
        // out" is the more specific and actionable truth for this
        // endpoint, even if the version also moved — report that before
        // falling back to a generic staleness conflict.
        const lockIsLive = before.status === 'checking_out' && before.checkoutLock?.expiresAt > now;

        if (lockIsLive) {
          const holder = await User.findById(before.checkoutLock?.userId, 'name').session(session);
          throw new AppError(
            409,
            'CART_LOCKED',
            `Checkout is already in progress (started by ${holder?.name ?? 'another member'})`,
            { holderUserId: before.checkoutLock?.userId, holderName: holder?.name }
          );
        }

        throw new AppError(409, 'CART_VERSION_CONFLICT', 'Cart has changed since you last loaded it');
      }

      const approvedItems = await CartItem.find({ cartId: cart._id, status: 'approved' }).session(
        session
      );

      if (approvedItems.length === 0) {
        throw new AppError(400, 'NO_APPROVED_ITEMS', 'Cart has no approved items to check out');
      }

      // Taking over an expired lock: restore the stale attempt's stock and
      // mark its order failed, in the SAME transaction as the new lock
      // acquire and the new decrement below — so stock is never double
      // counted or lost between the two attempts.
      if (isTakeoverAttempt) {
        const staleOrder = await Order.findOne({
          cartId: cart._id,
          status: 'pending_payment',
        }).session(session);

        if (staleOrder) {
          for (const item of staleOrder.items) {
            await Product.updateOne(
              { _id: item.productId },
              { $inc: { stock: item.quantity } },
              { session }
            );
          }
          await Order.updateOne({ _id: staleOrder._id }, { $set: { status: 'failed' } }, { session });
        }
      }

      const outOfStockItems = [];
      for (const item of approvedItems) {
        const result = await Product.updateOne(
          { _id: item.productId, stock: { $gte: item.quantity } },
          { $inc: { stock: -item.quantity } },
          { session }
        );
        if (result.modifiedCount === 0) {
          outOfStockItems.push({ productId: item.productId });
        }
      }

      if (outOfStockItems.length > 0) {
        throw new AppError(409, 'OUT_OF_STOCK', 'Some items are no longer in stock', {
          items: outOfStockItems,
        });
      }

      const productIds = approvedItems.map((item) => item.productId);
      const products = await Product.find({ _id: { $in: productIds } }).session(session);
      const productById = new Map(products.map((product) => [String(product._id), product]));

      const orderItems = approvedItems.map((item) => {
        const product = productById.get(String(item.productId));
        return {
          productId: item.productId,
          addedBy: item.addedBy,
          name: product.name,
          unitPricePaise: product.pricePaise,
          quantity: item.quantity,
        };
      });
      const totalPaise = orderItems.reduce(
        (sum, item) => sum + item.unitPricePaise * item.quantity,
        0
      );

      [order] = await Order.create(
        [
          {
            cartId: cart._id,
            placedBy: userId,
            items: orderItems,
            totalPaise,
            status: 'pending_payment',
            idempotencyKey,
          },
        ],
        { session }
      );

      [activity] = await Activity.create(
        [{ cartId: cart._id, actorId: userId, type: 'checkout_started', details: { orderId: order._id } }],
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

  emitCartUpdated({ cartId: cart._id, snapshot: cartSnapshot(updatedCart) });
  emitActivityCreated({ cartId: cart._id, activity });
  return order;
}

export async function payOrder(orderId, userId, { outcome }) {
  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found');
  }
  if (String(order.placedBy) !== String(userId)) {
    throw new AppError(403, 'FORBIDDEN', 'Only the person who started checkout can record payment');
  }

  const newStatus = outcome === 'success' ? 'paid' : 'failed';
  const session = await mongoose.startSession();
  let updatedOrder;
  let activity;
  let releasedCart;

  try {
    await session.withTransaction(async () => {
      updatedOrder = await Order.findOneAndUpdate(
        { _id: order._id, status: 'pending_payment' },
        { $set: { status: newStatus } },
        { new: true, session }
      );

      if (!updatedOrder) {
        throw new AppError(409, 'ORDER_ALREADY_DECIDED', 'This order has already been decided');
      }

      if (outcome === 'success') {
        const productIds = order.items.map((item) => item.productId);
        await CartItem.deleteMany(
          { cartId: order.cartId, productId: { $in: productIds }, status: 'approved' },
          { session }
        );
      } else {
        for (const item of order.items) {
          await Product.updateOne(
            { _id: item.productId },
            { $inc: { stock: item.quantity } },
            { session }
          );
        }
      }

      releasedCart = await Cart.findOneAndUpdate(
        { _id: order.cartId },
        { $set: { status: 'open' }, $unset: { checkoutLock: '' }, $inc: { version: 1 } },
        { new: true, session }
      );

      [activity] = await Activity.create(
        [
          {
            cartId: order.cartId,
            actorId: userId,
            type: outcome === 'success' ? 'order_paid' : 'order_failed',
            details: { orderId: order._id },
          },
        ],
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

  if (releasedCart) {
    emitCartUpdated({ cartId: order.cartId, snapshot: cartSnapshot(releasedCart) });
  }
  emitActivityCreated({ cartId: order.cartId, activity });
  return updatedOrder;
}
