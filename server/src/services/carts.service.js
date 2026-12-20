import mongoose from 'mongoose';
import { Cart } from '../models/Cart.js';
import { CartItem } from '../models/CartItem.js';
import { Proposal } from '../models/Proposal.js';
import { Message } from '../models/Message.js';
import { Activity } from '../models/Activity.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { withVersionedCartMutation } from './cartConcurrency.js';
import { emitCartUpdated, emitActivityCreated, emitMemberRemoved } from '../realtime/notifier.js';

function cartUpdateSnapshot(cart) {
  return { version: cart.version, status: cart.status, checkoutLock: cart.checkoutLock };
}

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

export async function withMemberNames(cart) {
  const users = await User.find(
    { _id: { $in: cart.members.map((member) => member.userId) } },
    'name'
  );
  const nameById = new Map(users.map((user) => [String(user._id), user.name]));

  const plainCart = cart.toObject ? cart.toObject() : cart;
  return {
    ...plainCart,
    members: plainCart.members.map((member) => ({
      ...member,
      name: nameById.get(String(member.userId)),
    })),
  };
}

export async function createCart({ ownerId, name, description }) {
  const session = await mongoose.startSession();
  let cart;

  try {
    await session.withTransaction(async () => {
      [cart] = await Cart.create(
        [
          {
            name,
            description,
            ownerId,
            members: [{ userId: ownerId, role: 'owner' }],
          },
        ],
        { session }
      );

      await Activity.create(
        [{ cartId: cart._id, actorId: ownerId, type: 'cart_created', details: { name } }],
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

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

export async function renameCart(cart, userId, { name, description, expectedVersion }) {
  if (!isOwner(cart, userId)) {
    throw new AppError(403, 'FORBIDDEN', 'Only the owner can rename this cart');
  }

  const set = {};
  if (name !== undefined) set.name = name;
  if (description !== undefined) set.description = description;

  const result = await withVersionedCartMutation(
    cart,
    expectedVersion,
    async ({ session, cart: updatedCart }) => {
      const renamed = await Cart.findOneAndUpdate(
        { _id: cart._id },
        { $set: set },
        { new: true, session }
      );

      const [activity] = await Activity.create(
        [{ cartId: cart._id, actorId: userId, type: 'cart_renamed', details: set }],
        { session }
      );

      return { cart: renamed ?? updatedCart, activity };
    }
  );

  emitCartUpdated({ cartId: cart._id, snapshot: cartUpdateSnapshot(result.cart) });
  emitActivityCreated({ cartId: cart._id, activity: result.activity });
  return result.cart;
}

export async function addMember(cart, userId, { email, userId: newMemberId, expectedVersion }) {
  if (!isOwner(cart, userId)) {
    throw new AppError(403, 'FORBIDDEN', 'Only the owner can add members');
  }

  const user = await User.findOne(newMemberId ? { _id: newMemberId } : { email });
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', newMemberId ? 'User not found' : 'No user with that email');
  }

  const alreadyMember = cart.members.some((member) => member.userId.equals(user._id));
  if (alreadyMember) {
    throw new AppError(409, 'MEMBER_EXISTS', 'User is already a member of this cart');
  }

  const result = await withVersionedCartMutation(cart, expectedVersion, async ({ session }) => {
    const updated = await Cart.findOneAndUpdate(
      { _id: cart._id, 'members.userId': { $ne: user._id } },
      { $push: { members: { userId: user._id, role: 'member' } } },
      { new: true, session }
    );

    if (!updated) {
      throw new AppError(409, 'MEMBER_EXISTS', 'User is already a member of this cart');
    }

    const [activity] = await Activity.create(
      [{ cartId: cart._id, actorId: userId, type: 'member_added', details: { userId: user._id } }],
      { session }
    );

    return { cart: updated, activity };
  });

  emitCartUpdated({ cartId: cart._id, snapshot: cartUpdateSnapshot(result.cart) });
  emitActivityCreated({ cartId: cart._id, activity: result.activity });
  return result.cart;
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

  const result = await withVersionedCartMutation(
    cart,
    expectedVersion,
    async ({ session, cart: updatedCart }) => {
      const pulled = await Cart.findOneAndUpdate(
        { _id: cart._id },
        { $pull: { members: { userId: targetUserId } } },
        { new: true, session }
      );

      const [activity] = await Activity.create(
        [{ cartId: cart._id, actorId: userId, type: 'member_removed', details: { userId: targetUserId } }],
        { session }
      );

      return { cart: pulled ?? updatedCart, activity };
    }
  );

  emitCartUpdated({ cartId: cart._id, snapshot: cartUpdateSnapshot(result.cart) });
  emitActivityCreated({ cartId: cart._id, activity: result.activity });
  await emitMemberRemoved({ cartId: cart._id, userId: targetUserId });
  return result.cart;
}

export async function deleteCart(cart, userId) {
  if (!isOwner(cart, userId)) {
    throw new AppError(403, 'FORBIDDEN', 'Only the owner can delete this cart');
  }

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const { deletedCount } = await Cart.deleteOne(
        { _id: cart._id, status: 'open' },
        { session }
      );

      if (deletedCount === 0) {
        throw new AppError(409, 'CART_LOCKED', 'Cart cannot be deleted while checkout is in progress');
      }

      await CartItem.deleteMany({ cartId: cart._id }, { session });
      await Proposal.deleteMany({ cartId: cart._id }, { session });
      await Message.deleteMany({ cartId: cart._id }, { session });
      await Activity.deleteMany({ cartId: cart._id }, { session });
    });
  } finally {
    await session.endSession();
  }
}
