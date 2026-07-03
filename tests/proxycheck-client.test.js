import { describe, expect, test } from 'vitest';
import { buildProxycheckUrl, lookupProxycheck } from '../src/providers/proxycheck-client.js';

describe('proxycheck client', () => {
  test('builds a free anonymous lookup URL and adds API key only when provided', () => {
    expect(buildProxycheckUrl('203.0.113.10')).toBe(
      'https://proxycheck.io/v3/203.0.113.10?vpn=1&asn=1&risk=1'
    );
    expect(buildProxycheckUrl('203.0.113.10', { apiKey: 'secret-key' })).toBe(
      'https://proxycheck.io/v3/203.0.113.10?vpn=1&asn=1&risk=1&key=secret-key'
    );
  });

  test('maps proxycheck risk and proxy flags into the shared IP risk record', async () => {
    const result = await lookupProxycheck('203.0.113.10', {
      now: () => 1_000,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          status: 'ok',
          '203.0.113.10': {
            network: {
              provider: 'Example ISP',
              organisation: 'Example Org',
              type: 'Business'
            },
            location: {
              country_name: 'Japan',
              country_code: 'JP',
              region_name: 'Tokyo',
              city_name: 'Tokyo',
              postal_code: '100-0001',
              latitude: 35.6895,
              longitude: 139.6917
            },
            detections: {
              proxy: true,
              vpn: true,
              tor: false,
              hosting: true,
              compromised: false,
              scraper: false,
              risk: 72
            }
          }
        })
      })
    });

    expect(result).toEqual({
      ip: '203.0.113.10',
      checkedAt: 1_000,
      source: 'proxycheck.io',
      riskScore: 72,
      riskScoreKind: 'provider',
      fraudScore: 72,
      riskLabel: 'high',
      ispName: 'Example ISP',
      organizationName: 'Example Org',
      geoLocation: {
        countryName: 'Japan',
        countryCode: 'JP',
        stateProvince: 'Tokyo',
        districtCounty: null,
        city: 'Tokyo',
        postalCode: '100-0001',
        latitude: 35.6895,
        longitude: 139.6917,
        display: 'Japan Tokyo'
      },
      proxyFlags: {
        proxy: true,
        vpn: true,
        tor: false,
        datacenter: true,
        abuser: false
      },
      lookupUrl: 'https://proxycheck.io/v3/203.0.113.10?vpn=1&asn=1&risk=1',
      providerError: null,
      errorKind: null
    });
  });

  test('reports rate limit responses without throwing', async () => {
    const result = await lookupProxycheck('203.0.113.10', {
      now: () => 2_000,
      fetchImpl: async () => ({
        ok: false,
        status: 429,
        json: async () => ({ status: 'warning', message: 'query limit reached' })
      })
    });

    expect(result).toMatchObject({
      ip: '203.0.113.10',
      checkedAt: 2_000,
      source: 'proxycheck.io',
      riskScore: null,
      fraudScore: null,
      providerError: {
        provider: 'proxycheck.io',
        kind: 'rate_limited'
      },
      errorKind: 'proxycheck_rate_limited'
    });
  });
});
