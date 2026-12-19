import mongoose from 'mongoose';
import { Cart } from '../models/Cart.js';
import { AppError } from '../utils/AppError.js';

export async function withVersionedCartMutation(cart, expectedVersion, mutate) {
  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const updatedCart = await Cart.findOneAndUpdate(
        { _id: cart._id, version: expectedVersion, status: 'open' },
        { $inc: { version: 1 } },
        { new: true, session }
      );

      if (!updatedCart) {
        const current = await Cart.findById(cart._id).session(session);

        if (current && current.status !== 'open') {
          throw new AppError(409, 'CART_LOCKED', 'Checkout is in progress for this cart');
        }

        throw new AppError(409, 'CART_VERSION_CONFLICT', 'Cart has changed since you last loaded it');
      }

      result = await mutate({ session, cart: updatedCart });
    });
  } finally {
    await session.endSession();
  }

  return result;
}
