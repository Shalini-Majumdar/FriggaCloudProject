import { CartItem } from '../models/CartItem.js';
import { Cart } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import { Activity } from '../models/Activity.js';
import { AppError } from '../utils/AppError.js';
import { withVersionedCartMutation } from './cartConcurrency.js';
import { emitCartUpdated, emitActivityCreated } from '../realtime/notifier.js';

function totalForStatus(items, status) {
  return items
    .filter((item) => item.status === status)
    .reduce((sum, item) => sum + item.quantity * item.productId.pricePaise, 0);
}

async function buildSnapshot(cartId, session) {
  const itemsQuery = CartItem.find({ cartId })
    .sort({ createdAt: 1 })
    .populate('productId', 'name pricePaise')
    .populate('addedBy', 'name')
    .populate('approvedBy', 'name');
  const cartQuery = Cart.findById(cartId);

  if (session) {
    itemsQuery.session(session);
    cartQuery.session(session);
  }

  const [items, cart] = await Promise.all([itemsQuery, cartQuery]);

  return {
    version: cart.version,
    status: cart.status,
    checkoutLock: cart.checkoutLock,
    items,
    approvedTotalPaise: totalForStatus(items, 'approved'),
    pendingTotalPaise: totalForStatus(items, 'pending'),
  };
}

function notifyAfterCommit(cartId, { snapshot, activity }) {
  emitCartUpdated({ cartId, snapshot });
  emitActivityCreated({ cartId, activity });
  return snapshot;
}

export async function listItems(cartId) {
  return buildSnapshot(cartId);
}

export async function addItem(cart, userId, { productId, quantity, expectedVersion }) {
  const product = await Product.findById(productId);
  if (!product) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found');
  }

  const singleMember = cart.members.length === 1;
  const status = singleMember ? 'approved' : 'pending';
  const setOnInsert = { addedBy: userId, status };
  if (singleMember) {
    setOnInsert.approvedBy = userId;
  }

  const result = await withVersionedCartMutation(cart, expectedVersion, async ({ session }) => {
    await CartItem.findOneAndUpdate(
      { cartId: cart._id, productId },
      {
        $inc: { quantity },
        $setOnInsert: setOnInsert,
      },
      { upsert: true, session }
    );

    const [activity] = await Activity.create(
      [{ cartId: cart._id, actorId: userId, type: 'item_added', details: { productId, quantity } }],
      { session }
    );

    return { snapshot: await buildSnapshot(cart._id, session), activity };
  });

  return notifyAfterCommit(cart._id, result);
}

export async function changeQuantity(cart, userId, itemId, { delta, expectedVersion }) {
  const result = await withVersionedCartMutation(cart, expectedVersion, async ({ session }) => {
    const filter = { _id: itemId, cartId: cart._id };
    if (delta === -1) {
      filter.quantity = { $gt: 1 };
    }

    const updatedItem = await CartItem.findOneAndUpdate(
      filter,
      { $inc: { quantity: delta } },
      { new: true, session }
    );

    if (!updatedItem) {
      const existing = await CartItem.findOne({ _id: itemId, cartId: cart._id }).session(session);
      if (!existing) {
        throw new AppError(404, 'NOT_FOUND', 'Item not found');
      }
      throw new AppError(400, 'QUANTITY_TOO_LOW', 'Quantity cannot go below 1');
    }

    const [activity] = await Activity.create(
      [{ cartId: cart._id, actorId: userId, type: 'quantity_changed', details: { itemId, delta } }],
      { session }
    );

    return { snapshot: await buildSnapshot(cart._id, session), activity };
  });

  return notifyAfterCommit(cart._id, result);
}

export async function approveItem(cart, userId, itemId, { expectedVersion }) {
  const result = await withVersionedCartMutation(cart, expectedVersion, async ({ session }) => {
    const updatedItem = await CartItem.findOneAndUpdate(
      { _id: itemId, cartId: cart._id, status: 'pending', addedBy: { $ne: userId } },
      { $set: { status: 'approved', approvedBy: userId } },
      { new: true, session }
    );

    if (!updatedItem) {
      const existing = await CartItem.findOne({ _id: itemId, cartId: cart._id }).session(session);

      if (!existing) {
        throw new AppError(404, 'NOT_FOUND', 'Item not found');
      }
      if (existing.status !== 'pending') {
        throw new AppError(409, 'ITEM_ALREADY_APPROVED', 'Item is already approved');
      }
      if (String(existing.addedBy) === String(userId)) {
        throw new AppError(403, 'FORBIDDEN', 'You cannot approve your own item');
      }
      throw new AppError(409, 'CONFLICT', 'Unable to approve item');
    }

    const [activity] = await Activity.create(
      [{ cartId: cart._id, actorId: userId, type: 'item_approved', details: { itemId } }],
      { session }
    );

    return { snapshot: await buildSnapshot(cart._id, session), activity };
  });

  return notifyAfterCommit(cart._id, result);
}

export async function removeItem(cart, userId, itemId, { expectedVersion }) {
  const result = await withVersionedCartMutation(cart, expectedVersion, async ({ session }) => {
    const deleted = await CartItem.findOneAndDelete({ _id: itemId, cartId: cart._id }, { session });

    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Item not found');
    }

    const [activity] = await Activity.create(
      [
        {
          cartId: cart._id,
          actorId: userId,
          type: 'item_removed',
          details: { itemId, productId: deleted.productId },
        },
      ],
      { session }
    );

    return { snapshot: await buildSnapshot(cart._id, session), activity };
  });

  return notifyAfterCommit(cart._id, result);
}

export async function listActivity(cartId, limit) {
  return Activity.find({ cartId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('actorId', 'name');
}
