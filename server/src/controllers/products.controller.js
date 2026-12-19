import * as productsService from '../services/products.service.js';

export async function list(req, res) {
  const result = await productsService.listProducts(req.validated.query);
  res.status(200).json({ success: true, data: result });
}

export async function categories(req, res) {
  const categoryList = await productsService.getCategories();
  res.status(200).json({ success: true, data: { categories: categoryList } });
}

export async function getById(req, res) {
  const product = await productsService.getProductById(req.validated.params.id);
  res.status(200).json({ success: true, data: { product } });
}
