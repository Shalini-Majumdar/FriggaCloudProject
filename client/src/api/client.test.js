import { afterEach, describe, it, expect, vi } from 'vitest';
import apiClient, { normalizeError } from './client.js';

describe('normalizeError', () => {
  it('maps a server error envelope to {status, code, message, details}', () => {
    const error = {
      response: {
        status: 409,
        data: {
          success: false,
          error: { code: 'EMAIL_TAKEN', message: 'Email is already registered' },
        },
      },
    };

    expect(normalizeError(error)).toEqual({
      status: 409,
      code: 'EMAIL_TAKEN',
      message: 'Email is already registered',
      details: undefined,
    });
  });

  it('carries through validation details when present', () => {
    const error = {
      response: {
        status: 400,
        data: {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Validation failed',
            details: [{ path: ['email'], message: 'Invalid email' }],
          },
        },
      },
    };

    const result = normalizeError(error);
    expect(result.code).toBe('VALIDATION_ERROR');
    expect(result.details).toEqual([{ path: ['email'], message: 'Invalid email' }]);
  });

  it('falls back to a generic shape for a response with no error envelope', () => {
    const error = { response: { status: 500, data: {} } };

    expect(normalizeError(error)).toEqual({
      status: 500,
      code: 'UNKNOWN_ERROR',
      message: 'Something went wrong',
      details: undefined,
    });
  });

  describe('API client URL', () => {
    it('sends auth requests to the API namespace', () => {
      expect(apiClient.getUri({ url: '/auth/register' })).toBe(
        `${apiClient.defaults.baseURL}/auth/register`
      );
      expect(apiClient.defaults.baseURL.endsWith('/api')).toBe(true);
    });
  });

  it('falls back to a network-error shape when there is no response at all', () => {
    const error = { message: 'Network Error' };

    expect(normalizeError(error)).toEqual({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the server',
      details: undefined,
    });
  });
});

describe('socketUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ['http://localhost:4000/api', 'http://localhost:4000'],
    ['http://localhost:4000', 'http://localhost:4000'],
    ['', undefined],
  ])('turns VITE_API_URL "%s" into %s', async (apiUrl, expected) => {
    vi.resetModules();
    vi.stubEnv('VITE_API_URL', apiUrl);
    const { socketUrl } = await import('./client.js');
    expect(socketUrl).toBe(expected);
  });
});
