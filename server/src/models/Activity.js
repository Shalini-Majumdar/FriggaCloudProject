import mongoose from 'mongoose';

const ACTIVITY_TYPES = [
  'cart_created',
  'cart_renamed',
  'member_added',
  'member_removed',
  'item_added',
  'quantity_changed',
  'item_approved',
  'item_removed',
  'checkout_started',
  'order_paid',
  'order_failed',
  'proposal_accepted',
  'proposal_rejected',
];

const activitySchema = new mongoose.Schema({
  cartId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cart',
    required: true,
  },
  actorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  type: {
    type: String,
    enum: ACTIVITY_TYPES,
    required: true,
  },
  details: {
    type: mongoose.Schema.Types.Mixed,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

activitySchema.index({ cartId: 1, createdAt: -1 });

export const Activity = mongoose.model('Activity', activitySchema);
export { ACTIVITY_TYPES };
