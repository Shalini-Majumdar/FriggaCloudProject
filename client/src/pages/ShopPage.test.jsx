import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '../context/ToastContext.jsx';
import ShopPage from './ShopPage.jsx';

const { apiClientMock } = vi.hoisted(() => ({
  apiClientMock: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../api/client.js', () => ({ default: apiClientMock }));

const products = [
  { _id: 'zero', name: 'Unavailable item', category: 'frozen', pricePaise: 100, stock: 0 },
  { _id: 'one', name: 'Single item', category: 'frozen', pricePaise: 100, stock: 1 },
  { _id: 'many', name: 'Available item', category: 'frozen', pricePaise: 100, stock: 12 },
];

describe('ShopPage', () => {
  beforeEach(() => {
    apiClientMock.get.mockImplementation((path) => {
      if (path === '/products/categories') return Promise.resolve({ categories: ['frozen'] });
      if (path === '/carts') return Promise.resolve({ carts: [] });
      if (path === '/products') return Promise.resolve({ items: products, total: products.length });
      throw new Error(`Unexpected API request: ${path}`);
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('shows remaining stock for every product without rendering product photos', async () => {
    const { container } = render(
      <ToastProvider>
        <ShopPage />
      </ToastProvider>
    );

    expect(await screen.findByText('Out of stock (0 left)')).toBeInTheDocument();
    expect(screen.getByText('1 left')).toBeInTheDocument();
    expect(screen.getByText('12 left')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });
});
