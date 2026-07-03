import { describe, expect, test } from 'vitest';
import { lookupIpRisk } from '../src/ip-risk-service.js';

describe('IP risk service', () => {
  test('uses proxycheck as the primary provider', async () => {
    const calls = [];
    const result = await lookupIpRisk('203.0.113.10', {
      now: () => 5_000,
      fetchImpl: async (url) => {
        calls.push(url);
        return {
          ok: true,
          status: 200,
          json: async () => ({
            status: 'ok',
            ip: '203.0.113.10',
            risk: 8,
            proxy: 'no'
          })
        };
      }
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]).toBe('https://proxycheck.io/v3/203.0.113.10?vpn=1&asn=1&risk=1');
    expect(result).toMatchObject({
      source: 'proxycheck.io',
      riskScore: 8,
      riskScoreKind: 'provider',
      fraudScore: 8,
      errorKind: null
    });
  });

  test('falls back to ipapi.is when proxycheck is unavailable', async () => {
    const calls = [];
    const result = await lookupIpRisk('203.0.113.10', {
      now: () => 6_000,
      fetchImpl: async (url) => {
        calls.push(url);
        if (String(url).startsWith('https://proxycheck.io/')) {
          return {
            ok: false,
            status: 429,
            json: async () => ({ status: 'warning', message: 'query limit reached' })
          };
        }

        return {
          ok: true,
          status: 200,
          json: async () => ({
            ip: '203.0.113.10',
            is_proxy: false,
            is_vpn: true,
            is_tor: false,
            is_datacenter: false,
            is_abuser: false
          })
        };
      }
    });

    expect(calls).toEqual([
      'https://proxycheck.io/v3/203.0.113.10?vpn=1&asn=1&risk=1',
      'https://api.ipapi.is/?q=203.0.113.10'
    ]);
    expect(result).toMatchObject({
      source: 'ipapi.is',
      riskScore: 45,
      riskScoreKind: 'estimated',
      providerError: {
        provider: 'proxycheck.io',
        kind: 'rate_limited'
      },
      errorKind: null
    });
  });

  test('preserves rate-limit context when proxycheck is limited and fallback also fails', async () => {
    const result = await lookupIpRisk('203.0.113.10', {
      now: () => 7_000,
      fetchImpl: async (url) => {
        if (String(url).startsWith('https://proxycheck.io/')) {
          return {
            ok: false,
            status: 429,
            json: async () => ({ message: 'query limit reached' })
          };
        }

        return {
          ok: false,
          status: 403,
          json: async () => ({ message: 'forbidden' })
        };
      }
    });

    expect(result).toMatchObject({
      ip: '203.0.113.10',
      checkedAt: 7_000,
      source: null,
      riskScore: null,
      fraudScore: null,
      providerError: {
        provider: 'proxycheck.io',
        kind: 'rate_limited',
        message: 'proxycheck_rate_limited; ipapi_forbidden'
      },
      errorKind: 'proxycheck_rate_limited'
    });
  });
});
