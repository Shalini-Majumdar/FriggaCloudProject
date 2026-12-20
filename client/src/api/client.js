import axios from 'axios';

export const TOKEN_KEY = 'cartmates_token';

// Trade-off: the JWT lives in localStorage, readable by any script running
// on this page (an XSS bug anywhere in the app or its dependencies could
// exfiltrate it) — an httpOnly cookie would be immune to that, but needs
// CSRF protection and a cookie-aware CORS/SameSite setup on the server.
// localStorage is chosen here for simplicity: this is a single first-party
// client with no third-party scripts, not a production security decision.
export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function normalizeError(error) {
  if (error.response) {
    const body = error.response.data;
    if (body?.error) {
      return {
        status: error.response.status,
        code: body.error.code,
        message: body.error.message,
        details: body.error.details,
      };
    }
    return {
      status: error.response.status,
      code: 'UNKNOWN_ERROR',
      message: 'Something went wrong',
      details: undefined,
    };
  }

  return {
    status: 0,
    code: 'NETWORK_ERROR',
    message: 'Unable to reach the server',
    details: undefined,
  };
}

const configuredApiUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, '');
const apiBaseUrl = configuredApiUrl
  ? configuredApiUrl.endsWith('/api')
    ? configuredApiUrl
    : `${configuredApiUrl}/api`
  : '/api';

// Socket.IO reads a URL path as a namespace, so it needs the server address
// without /api. Undefined means "same origin as the page".
export const socketUrl = configuredApiUrl?.replace(/\/api$/, '') || undefined;

const apiClient = axios.create({
  baseURL: apiBaseUrl,
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response.data.data,
  (error) => {
    const normalized = normalizeError(error);

    if (normalized.status === 401) {
      clearStoredToken();
      window.location.assign('/login');
    }

    return Promise.reject(normalized);
  }
);

export default apiClient;

// Note: axios sends a DELETE request body via the `data` config key, e.g.
// apiClient.delete(`/carts/${cartId}`, { data: { expectedVersion } }) —
// not as a plain second positional argument (DELETE has no body param).
