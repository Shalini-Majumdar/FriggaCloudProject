import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  cartId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Cart',
    required: true,
  },
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  senderType: {
    type: String,
    enum: ['user', 'assistant'],
    required: true,
  },
  text: {
    type: String,
    required: true,
  },
  proposalId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Proposal',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

messageSchema.index({ cartId: 1, createdAt: 1 });

export const Message = mongoose.model('Message', messageSchema);
