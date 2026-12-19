import { Product } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const SORT_SPECS = {
  price_asc: { pricePaise: 1, _id: 1 },
  price_desc: { pricePaise: -1, _id: 1 },
  name: { name: 1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
};

export async function listProducts({ search, category, minPrice, maxPrice, sort, page, limit }) {
  const filter = {};

  if (search) {
    filter.name = new RegExp(escapeRegExp(search), 'i');
  }

  if (category) {
    filter.category = category;
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.pricePaise = {};
    if (minPrice !== undefined) filter.pricePaise.$gte = minPrice;
    if (maxPrice !== undefined) filter.pricePaise.$lte = maxPrice;
  }

  const sortSpec = SORT_SPECS[sort];
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Product.find(filter).sort(sortSpec).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);

  return { items, page, total };
}

export async function getCategories() {
  return Product.distinct('category');
}

export async function getProductById(id) {
  const product = await Product.findById(id);
  if (!product) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found');
  }
  return product;
}
