import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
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

const carts = [
  { _id: 'solo', name: 'Groceries', version: 1, members: [{}] },
  { _id: 'trip', name: 'Goa trip', version: 7, members: [{}, {}] },
];

function renderPage() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <ShopPage />
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('ShopPage', () => {
  beforeEach(() => {
    apiClientMock.get.mockImplementation((path) => {
      if (path === '/products/categories') return Promise.resolve({ categories: ['frozen'] });
      if (path === '/carts') return Promise.resolve({ carts });
      if (path === '/products') return Promise.resolve({ items: products, total: products.length });
      throw new Error(`Unexpected API request: ${path}`);
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('shows remaining stock without photos or cart controls on the card', async () => {
    const { container } = renderPage();

    expect(await screen.findByText('Out of stock (0 left)')).toBeInTheDocument();
    expect(screen.getByText('1 left')).toBeInTheDocument();
    expect(screen.getByText('12 left')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('article select, article input')).toBeNull();
    expect(screen.getByRole('button', { name: 'Out of stock' })).toBeDisabled();
  });

  it('adds to the chosen cart using the version loaded when the popup opens', async () => {
    apiClientMock.post.mockResolvedValue({});
    renderPage();

    fireEvent.click((await screen.findAllByRole('button', { name: 'Add to cart' }))[1]);
    const cartSelect = await screen.findByLabelText('Which cart?');
    expect(screen.getByRole('option', { name: 'Goa trip (shared)' })).toBeInTheDocument();
    fireEvent.change(cartSelect, { target: { value: 'trip' } });
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(apiClientMock.post).toHaveBeenCalledWith('/carts/trip/items', {
      productId: 'many',
      quantity: 3,
      expectedVersion: 7,
    });
  });

  it('sends rupee price filters to the API as integer paise', async () => {
    renderPage();
    const preset = screen.getByRole('button', { name: '₹250 – ₹500' });

    fireEvent.click(preset);

    expect(preset).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Min ₹')).toHaveValue(250);
    await waitFor(() =>
      expect(apiClientMock.get).toHaveBeenCalledWith('/products', {
        params: expect.objectContaining({ minPrice: 25000, maxPrice: 50000 }),
      })
    );

    fireEvent.change(screen.getByLabelText('Max ₹'), { target: { value: '299.99' } });

    expect(preset).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() =>
      expect(apiClientMock.get).toHaveBeenCalledWith('/products', {
        params: expect.objectContaining({ minPrice: 25000, maxPrice: 29999 }),
      })
    );
  });
});
