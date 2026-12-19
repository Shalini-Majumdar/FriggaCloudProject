import mongoose from 'mongoose';

const isInteger = (value) => Number.isInteger(value);

const productSchema = new mongoose.Schema(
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
    category: {
      type: String,
      required: true,
      trim: true,
    },
    imageUrl: {
      type: String,
      trim: true,
    },
    pricePaise: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => isInteger(value) && value > 0,
        message: 'pricePaise must be a positive integer',
      },
    },
    stock: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: (value) => isInteger(value) && value >= 0,
        message: 'stock must be a non-negative integer',
      },
    },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', description: 'text' });
productSchema.index({ category: 1, pricePaise: 1 });

export const Product = mongoose.model('Product', productSchema);
