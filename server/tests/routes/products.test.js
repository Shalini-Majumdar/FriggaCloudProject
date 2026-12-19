import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { startTestDb, stopTestDb, clearTestDb } from '../helpers/db.js';
import { Product } from '../../src/models/Product.js';

const app = createApp({ clientOrigin: 'http://localhost:5173' });

async function seedProducts() {
  return Product.create([
    { name: 'Chocolate Bar', description: 'Milk chocolate', category: 'snacks', pricePaise: 9000, stock: 10 },
    { name: 'Apple', description: 'Fresh apple', category: 'produce', pricePaise: 18000, stock: 20 },
    { name: 'Banana', description: 'Fresh banana', category: 'produce', pricePaise: 4000, stock: 30 },
    { name: 'Milk', description: 'Whole milk', category: 'dairy', pricePaise: 6500, stock: 15 },
  ]);
}

describe('products routes', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  describe('GET /api/products', () => {
    it('matches a partial word in the name', async () => {
      await seedProducts();
      const res = await request(app).get('/api/products').query({ search: 'choc' });

      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].name).toBe('Chocolate Bar');
    });

    it('filters by category', async () => {
      await seedProducts();
      const res = await request(app).get('/api/products').query({ category: 'produce' });

      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(2);
      expect(res.body.data.items.every((p) => p.category === 'produce')).toBe(true);
    });

    it('filters by price range', async () => {
      await seedProducts();
      const res = await request(app)
        .get('/api/products')
        .query({ minPrice: 5000, maxPrice: 10000 });

      expect(res.status).toBe(200);
      const names = res.body.data.items.map((p) => p.name).sort();
      expect(names).toEqual(['Chocolate Bar', 'Milk']);
    });

    it('sorts by price_asc', async () => {
      await seedProducts();
      const res = await request(app).get('/api/products').query({ sort: 'price_asc' });

      const prices = res.body.data.items.map((p) => p.pricePaise);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    });

    it('sorts by price_desc', async () => {
      await seedProducts();
      const res = await request(app).get('/api/products').query({ sort: 'price_desc' });

      const prices = res.body.data.items.map((p) => p.pricePaise);
      expect(prices).toEqual([...prices].sort((a, b) => b - a));
    });

    it('sorts by name', async () => {
      await seedProducts();
      const res = await request(app).get('/api/products').query({ sort: 'name' });

      const names = res.body.data.items.map((p) => p.name);
      expect(names).toEqual([...names].sort());
    });

    it('sorts by newest', async () => {
      await seedProducts();
      const res = await request(app).get('/api/products').query({ sort: 'newest' });

      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(4);
    });

    it('paginates with page and limit', async () => {
      await seedProducts();
      const res = await request(app)
        .get('/api/products')
        .query({ page: 2, limit: 2, sort: 'name' });

      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(2);
      expect(res.body.data.page).toBe(2);
      expect(res.body.data.total).toBe(4);
    });

    it('rejects a limit above 50 with 400', async () => {
      const res = await request(app).get('/api/products').query({ limit: 100 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects an invalid sort value with 400', async () => {
      const res = await request(app).get('/api/products').query({ sort: 'invalid' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects minPrice greater than maxPrice with 400', async () => {
      const res = await request(app)
        .get('/api/products')
        .query({ minPrice: 100, maxPrice: 50 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/products/categories', () => {
    it('returns the distinct categories', async () => {
      await seedProducts();
      const res = await request(app).get('/api/products/categories');

      expect(res.status).toBe(200);
      expect(res.body.data.categories.sort()).toEqual(['dairy', 'produce', 'snacks']);
    });
  });

  describe('GET /api/products/:id', () => {
    it('returns a product by id', async () => {
      const [product] = await seedProducts();
      const res = await request(app).get(`/api/products/${product._id}`);

      expect(res.status).toBe(200);
      expect(res.body.data.product.name).toBe('Chocolate Bar');
    });

    it('rejects an invalid ObjectId with 400', async () => {
      const res = await request(app).get('/api/products/not-an-id');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 404 for a well-formed but missing id', async () => {
      const res = await request(app).get('/api/products/507f1f77bcf86cd799439011');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });
});
