import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Loading from '../components/Loading.jsx';

export default function PublicOnlyRoute() {
  const { status } = useAuth();

  if (status === 'loading') {
    return <Loading />;
  }

  if (status === 'authenticated') {
    return <Navigate to="/carts" replace />;
  }

  return <Outlet />;
}
