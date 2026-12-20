import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import apiClient, { getStoredToken, setStoredToken, clearStoredToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(getStoredToken());
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const existingToken = getStoredToken();
    if (!existingToken) {
      setStatus('anonymous');
      return;
    }

    apiClient
      .get('/auth/me')
      .then((data) => {
        setUser(data.user);
        setStatus('authenticated');
      })
      .catch(() => {
        clearStoredToken();
        setToken(null);
        setStatus('anonymous');
      });
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await apiClient.post('/auth/login', { email, password });
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    setStatus('authenticated');
    return data.user;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const data = await apiClient.post('/auth/register', { name, email, password });
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    setStatus('authenticated');
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
    setStatus('anonymous');
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, status, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
