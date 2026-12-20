import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext.jsx';
import CartDetailPage from './CartDetailPage.jsx';

const { apiClientMock } = vi.hoisted(() => ({ apiClientMock: { get: vi.fn() } }));

vi.mock('../api/client.js', () => ({ default: apiClientMock }));
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: () => ({ user: { _id: 'priya' } }) }));
vi.mock('../hooks/useCartRealtime.js', () => ({
  useCartRealtime: () => ({ viewers: [], connectionStatus: 'connected' }),
}));

const cart = {
  _id: 'cart',
  name: 'Weekend Trip',
  ownerId: 'priya',
  members: [
    { userId: 'priya', name: 'Priya' },
    { userId: 'ben', name: 'Ben' },
  ],
  version: 1,
  status: 'open',
};

function pendingItem(id, name, addedBy) {
  return {
    _id: id,
    productId: { _id: id, name, pricePaise: 5000 },
    quantity: 1,
    status: 'pending',
    addedBy,
  };
}

describe('CartDetailPage', () => {
  afterEach(cleanup);

  it('explains why own items cannot be approved and shows the pending total', async () => {
    const responses = {
      '/carts/cart': { cart },
      '/carts/cart/items': {
        version: 1,
        status: 'open',
        approvedTotalPaise: 0,
        pendingTotalPaise: 10000,
        items: [
          pendingItem('rice', 'Rice', { _id: 'priya', name: 'Priya' }),
          pendingItem('milk', 'Milk', { _id: 'ben', name: 'Ben' }),
        ],
      },
      '/carts/cart/activity': { activity: [] },
    };
    apiClientMock.get.mockImplementation((path) => Promise.resolve(responses[path]));

    render(
      <MemoryRouter initialEntries={['/carts/cart']}>
        <ToastProvider>
          <Routes>
            <Route path="/carts/:cartId" element={<CartDetailPage />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>
    );

    const ownRow = within((await screen.findByText('Rice')).closest('li'));
    const otherRow = within(screen.getByText('Milk').closest('li'));

    expect(ownRow.getByText('Waiting for another member to approve')).toBeInTheDocument();
    expect(ownRow.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(otherRow.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
    expect(otherRow.queryByText(/Waiting for another member/)).toBeNull();
    expect(screen.getByText('₹100.00')).toBeInTheDocument();
  });
});
