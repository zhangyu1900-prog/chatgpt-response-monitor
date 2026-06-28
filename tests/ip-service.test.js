import { describe, expect, test } from 'vitest';
import { fetchPublicIp } from '../src/ip-service.js';

describe('fetchPublicIp', () => {
  test('returns the primary service IP when the first request succeeds', async () => {
    const calls = [];
    const fetchImpl = async (url) => {
      calls.push(url);
      return {
        ok: true,
        async json() {
          return { ip: '203.0.113.10' };
        }
      };
    };

    const result = await fetchPublicIp({ fetchImpl, now: () => 123 });

    expect(result).toEqual({
      ip: '203.0.113.10',
      checkedAt: 123,
      source: 'api.ipify.org',
      errorKind: null
    });
    expect(calls).toHaveLength(1);
  });

  test('falls back to the secondary service when the primary fails', async () => {
    const calls = [];
    const fetchImpl = async (url) => {
      calls.push(url);
      if (calls.length === 1) {
        throw new Error('primary unavailable');
      }
      return {
        ok: true,
        async json() {
          return { ip: '2001:db8::1' };
        }
      };
    };

    const result = await fetchPublicIp({ fetchImpl, now: () => 456 });

    expect(result).toMatchObject({
      ip: '2001:db8::1',
      checkedAt: 456,
      source: 'api64.ipify.org',
      errorKind: null
    });
    expect(calls).toHaveLength(2);
  });

  test('returns a metadata-only failure record when all services fail', async () => {
    const result = await fetchPublicIp({
      fetchImpl: async () => ({ ok: false, status: 503 }),
      now: () => 789
    });

    expect(result).toEqual({
      ip: null,
      checkedAt: 789,
      source: null,
      errorKind: 'ip_lookup_failed'
    });
  });
});
