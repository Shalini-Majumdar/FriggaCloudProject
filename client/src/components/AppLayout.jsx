import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div>
      <nav>
        <Link to="/shop">Shop</Link>
        <Link to="/carts">My carts</Link>
        <Link to="/orders">Orders</Link>
        <span>{user?.name}</span>
        <button type="button" onClick={logout}>
          Logout
        </button>
      </nav>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
