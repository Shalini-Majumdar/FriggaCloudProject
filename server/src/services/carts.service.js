import mongoose from 'mongoose';
import { Cart } from '../models/Cart.js';
import { CartItem } from '../models/CartItem.js';
import { Proposal } from '../models/Proposal.js';
import { Message } from '../models/Message.js';
import { Activity } from '../models/Activity.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

export async function getCartForMember(cartId, userId) {
  const cart = await Cart.findById(cartId);

  if (!cart || !cart.members.some((member) => member.userId.equals(userId))) {
    throw new AppError(404, 'NOT_FOUND', 'Cart not found');
  }

  return cart;
}

export function isOwner(cart, userId) {
  return cart.ownerId.equals(userId);
}

export async function createCart({ ownerId, name, description }) {
  const cart = await Cart.create({
    name,
    description,
    ownerId,
    members: [{ userId: ownerId, role: 'owner' }],
  });

  await Activity.create({
    cartId: cart._id,
    actorId: ownerId,
    type: 'cart_created',
    details: { name },
  });

  return cart;
}

export async function listMyCarts(userId) {
  const castUserId = new mongoose.Types.ObjectId(userId);

  return Cart.aggregate([
    { $match: { 'members.userId': castUserId } },
    {
      $lookup: {
        from: 'cartitems',
        let: { cartId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [{ $eq: ['$cartId', '$$cartId'] }, { $eq: ['$status', 'approved'] }],
              },
            },
          },
          {
            $lookup: {
              from: 'products',
              localField: 'productId',
              foreignField: '_id',
              as: 'product',
            },
          },
          { $unwind: '$product' },
          {
            $group: {
              _id: null,
              itemCount: { $sum: 1 },
              approvedTotalPaise: { $sum: { $multiply: ['$quantity', '$product.pricePaise'] } },
            },
          },
        ],
        as: 'itemSummary',
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: 'members.userId',
        foreignField: '_id',
        as: 'memberUsers',
      },
    },
    {
      $addFields: {
        itemCount: { $ifNull: [{ $arrayElemAt: ['$itemSummary.itemCount', 0] }, 0] },
        approvedTotalPaise: {
          $ifNull: [{ $arrayElemAt: ['$itemSummary.approvedTotalPaise', 0] }, 0],
        },
        members: {
          $map: {
            input: '$members',
            as: 'm',
            in: {
              userId: '$$m.userId',
              role: '$$m.role',
              name: {
                $let: {
                  vars: {
                    matched: {
                      $first: {
                        $filter: {
                          input: '$memberUsers',
                          as: 'u',
                          cond: { $eq: ['$$u._id', '$$m.userId'] },
                        },
                      },
                    },
                  },
                  in: '$$matched.name',
                },
              },
            },
          },
        },
      },
    },
    { $project: { itemSummary: 0, memberUsers: 0 } },
  ]);
}

async function runCartMutation(cart, filter, update) {
  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const updated = await Cart.findOneAndUpdate(filter, update.cartUpdate, {
        new: true,
        session,
      });

      if (!updated) {
        throw new AppError(409, 'CART_VERSION_CONFLICT', 'Cart has changed since you last loaded it');
      }

      await Activity.create([update.activity(updated)], { session });
      result = updated;
    });
  } finally {
    await session.endSession();
  }

  return result;
}

export async function renameCart(cart, userId, { name, description, expectedVersion }) {
  if (!isOwner(cart, userId)) {
    throw new AppError(403, 'FORBIDDEN', 'Only the owner can rename this cart');
  }

  const set = {};
  if (name !== undefined) set.name = name;
  if (description !== undefined) set.description = description;

  return runCartMutation(
    cart,
    { _id: cart._id, version: expectedVersion },
    {
      cartUpdate: { $set: set, $inc: { version: 1 } },
      activity: () => ({
        cartId: cart._id,
        actorId: userId,
        type: 'cart_renamed',
        details: set,
      }),
    }
  );
}

export async function addMember(cart, userId, { email, expectedVersion }) {
  if (!isOwner(cart, userId)) {
    throw new AppError(403, 'FORBIDDEN', 'Only the owner can add members');
  }

  const user = await User.findOne({ email });
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'No user with that email');
  }

  const alreadyMember = cart.members.some((member) => member.userId.equals(user._id));
  if (alreadyMember) {
    throw new AppError(409, 'MEMBER_EXISTS', 'User is already a member of this cart');
  }

  return runCartMutation(
    cart,
    { _id: cart._id, version: expectedVersion, 'members.userId': { $ne: user._id } },
    {
      cartUpdate: {
        $push: { members: { userId: user._id, role: 'member' } },
        $inc: { version: 1 },
      },
      activity: () => ({
        cartId: cart._id,
        actorId: userId,
        type: 'member_added',
        details: { userId: user._id, email },
      }),
    }
  );
}

export async function removeMember(cart, userId, targetUserId, { expectedVersion }) {
  const ownerActing = isOwner(cart, userId);
  const isSelf = String(userId) === String(targetUserId);

  if (!ownerActing && !isSelf) {
    throw new AppError(403, 'FORBIDDEN', 'You can only remove yourself');
  }

  if (ownerActing && isSelf) {
    throw new AppError(403, 'FORBIDDEN', 'The owner cannot leave their own cart');
  }

  const targetIsMember = cart.members.some((member) => member.userId.equals(targetUserId));
  if (!targetIsMember) {
    throw new AppError(404, 'NOT_FOUND', 'That user is not a member of this cart');
  }

  return runCartMutation(
    cart,
    { _id: cart._id, version: expectedVersion },
    {
      cartUpdate: { $pull: { members: { userId: targetUserId } }, $inc: { version: 1 } },
      activity: () => ({
        cartId: cart._id,
        actorId: userId,
        type: 'member_removed',
        details: { userId: targetUserId },
      }),
    }
  );
}

export async function deleteCart(cart, userId) {
  if (!isOwner(cart, userId)) {
    throw new AppError(403, 'FORBIDDEN', 'Only the owner can delete this cart');
  }

  if (cart.status !== 'open') {
    throw new AppError(409, 'CART_LOCKED', 'Cart cannot be deleted while checkout is in progress');
  }

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      await CartItem.deleteMany({ cartId: cart._id }, { session });
      await Proposal.deleteMany({ cartId: cart._id }, { session });
      await Message.deleteMany({ cartId: cart._id }, { session });
      await Activity.deleteMany({ cartId: cart._id }, { session });
      await Cart.deleteOne({ _id: cart._id }, { session });
    });
  } finally {
    await session.endSession();
  }
}
