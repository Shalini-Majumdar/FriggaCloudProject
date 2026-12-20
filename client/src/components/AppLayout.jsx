import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import styles from './AppLayout.module.css';

export default function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className={styles.app}>
      <nav className={styles.navigation} aria-label="Main navigation">
        <div className={styles.navigationInner}>
          <Link className={styles.brand} to="/shop">
            <span className={styles.brandMark} aria-hidden="true">
              C
            </span>
            CartMates
          </Link>
          <div className={styles.links}>
            <NavLink
              to="/shop"
              className={({ isActive }) => (isActive ? styles.activeLink : undefined)}
            >
              Shop
            </NavLink>
            <NavLink
              to="/carts"
              className={({ isActive }) => (isActive ? styles.activeLink : undefined)}
            >
              My carts
            </NavLink>
            <NavLink
              to="/orders"
              className={({ isActive }) => (isActive ? styles.activeLink : undefined)}
            >
              Orders
            </NavLink>
          </div>
          <div className={styles.account}>
            <span className={styles.userName}>{user?.name}</span>
            <button className={styles.logout} type="button" onClick={logout}>
              Logout
            </button>
          </div>
        </div>
      </nav>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
