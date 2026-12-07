import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('public tracking API client', () => {
  it('treats a 404 response as an unknown tracking token', async () => {
    vi.stubEnv('NEXT_PUBLIC_USE_MOCKS', 'false');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { message: 'No order found.' } }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );
    vi.resetModules();

    const { apiClient } = await import('@/lib/api-client');
    await expect(apiClient.getPublicTracking('missing-token')).resolves.toBeNull();
  });

  it('surfaces server failures instead of treating them as an unknown token', async () => {
    vi.stubEnv('NEXT_PUBLIC_USE_MOCKS', 'false');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { message: 'Database unavailable.' } }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );
    vi.resetModules();

    const { apiClient } = await import('@/lib/api-client');
    await expect(apiClient.getPublicTracking('some-token')).rejects.toThrow(
      'Database unavailable.'
    );
  });
});
