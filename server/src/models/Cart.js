import mongoose from 'mongoose';

const memberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['owner', 'member'],
      required: true,
    },
  },
  { _id: false }
);

const checkoutLockSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { _id: false }
);

const cartSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: {
      type: [memberSchema],
      default: [],
    },
    version: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['open', 'checking_out'],
      default: 'open',
    },
    checkoutLock: {
      type: checkoutLockSchema,
      default: undefined,
    },
  },
  { timestamps: true }
);

cartSchema.index({ 'members.userId': 1 });

export const Cart = mongoose.model('Cart', cartSchema);
