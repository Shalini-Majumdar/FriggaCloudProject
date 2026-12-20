import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext.jsx';
import CartsPage from './CartsPage.jsx';

const { apiClientMock } = vi.hoisted(() => ({
  apiClientMock: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

vi.mock('../api/client.js', () => ({ default: apiClientMock }));
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: () => ({ user: { _id: 'me' } }) }));

const asha = { userId: 'me', role: 'owner', name: 'Asha' };
const ben = { userId: 'ben', role: 'member', name: 'Ben' };

function makeCart(overrides) {
  return {
    _id: 'cart',
    name: 'Cart',
    ownerId: 'me',
    members: [asha],
    version: 0,
    approvedTotalPaise: 0,
    createdAt: '2026-12-20T10:00:00.000Z',
    ...overrides,
  };
}

const carts = [
  makeCart({ _id: 'solo', name: 'Groceries' }),
  makeCart({ _id: 'trip', name: 'Goa trip', version: 4, members: [asha, ben] }),
  makeCart({
    _id: 'joined',
    name: 'Office party',
    ownerId: 'ben',
    members: [
      { ...ben, role: 'owner' },
      { ...asha, role: 'member' },
    ],
  }),
];

async function renderPage() {
  render(
    <MemoryRouter>
      <ToastProvider>
        <CartsPage />
      </ToastProvider>
    </MemoryRouter>
  );
  await screen.findByText('Groceries');
}

async function pickCara() {
  fireEvent.change(screen.getByLabelText('Add Friends'), { target: { value: 'ca' } });
  fireEvent.click(await screen.findByRole('button', { name: /cara@example.com/ }));
}

describe('CartsPage', () => {
  beforeEach(() => {
    apiClientMock.get.mockImplementation((path) =>
      Promise.resolve(
        path === '/users'
          ? { users: [{ _id: 'cara', name: 'Cara', email: 'cara@example.com' }] }
          : { carts }
      )
    );
  });

  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('marks shared carts and only lets the owner edit or delete', async () => {
    await renderPage();
    const card = (name) => within(screen.getByText(name).closest('article'));

    expect(card('Groceries').queryByText('Shared')).toBeNull();
    expect(card('Goa trip').getByText('Shared')).toBeInTheDocument();
    expect(card('Goa trip').getByRole('button', { name: 'Edit Goa trip' })).toBeInTheDocument();
    expect(card('Office party').getByText('Shared')).toBeInTheDocument();
    expect(card('Office party').queryByRole('button')).toBeNull();
  });

  it('creates a cart and shares it with the friends picked from search', async () => {
    apiClientMock.post
      .mockResolvedValueOnce({ cart: makeCart({ _id: 'new' }) })
      .mockResolvedValueOnce({ cart: { version: 1 } });
    await renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'New Cart' }));
    fireEvent.change(screen.getByLabelText('Cart Title'), { target: { value: 'Weekend' } });
    fireEvent.click(screen.getByLabelText('Share this cart with friends'));
    await pickCara();
    fireEvent.click(screen.getByRole('button', { name: 'Add New Cart' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(apiClientMock.post.mock.calls).toEqual([
      ['/carts', { name: 'Weekend', description: undefined }],
      ['/carts/new/members', { email: 'cara@example.com', expectedVersion: 0 }],
    ]);
  });

  it('chains the cart version through rename, member removal and member add', async () => {
    const trip = carts[1];
    apiClientMock.patch.mockResolvedValue({ cart: { ...trip, version: 5 } });
    apiClientMock.delete.mockResolvedValue({ cart: { version: 6 } });
    apiClientMock.post.mockResolvedValue({ cart: { version: 7 } });
    await renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Goa trip' }));
    fireEvent.change(screen.getByLabelText('Cart Title'), { target: { value: 'Goa 2027' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Ben' }));
    await pickCara();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(apiClientMock.patch).toHaveBeenCalledWith('/carts/trip', {
      name: 'Goa 2027',
      description: '',
      expectedVersion: 4,
    });
    expect(apiClientMock.delete).toHaveBeenCalledWith('/carts/trip/members/ben', {
      data: { expectedVersion: 5 },
    });
    expect(apiClientMock.post).toHaveBeenCalledWith('/carts/trip/members', {
      email: 'cara@example.com',
      expectedVersion: 6,
    });
  });

  it('reports a version conflict and reloads the carts', async () => {
    apiClientMock.patch.mockRejectedValue({ code: 'CART_VERSION_CONFLICT', message: 'stale' });
    await renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Groceries' }));
    fireEvent.change(screen.getByLabelText('Cart Title'), { target: { value: 'Food' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText(/Someone else changed this cart/)).toBeInTheDocument();
    await waitFor(() => expect(apiClientMock.get).toHaveBeenCalledTimes(2));
  });
});
