import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute.jsx';

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ status: 'anonymous' }),
}));

describe('ProtectedRoute', () => {
  it('redirects to /login when logged out', () => {
    render(
      <MemoryRouter initialEntries={['/carts']}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/carts" element={<div>Secret carts</div>} />
          </Route>
          <Route path="/login" element={<div>Login page</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Login page')).toBeInTheDocument();
    expect(screen.queryByText('Secret carts')).not.toBeInTheDocument();
  });
});
