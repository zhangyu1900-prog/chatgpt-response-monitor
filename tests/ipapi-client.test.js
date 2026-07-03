import { describe, expect, test } from 'vitest';
import { buildIpapiUrl, estimateIpapiRiskScore, lookupIpapi } from '../src/providers/ipapi-client.js';

describe('ipapi.is client', () => {
  test('builds the anonymous HTTPS lookup URL', () => {
    expect(buildIpapiUrl('203.0.113.10')).toBe('https://api.ipapi.is/?q=203.0.113.10');
  });

  test('estimates risk score from security flags with a 100 point cap', () => {
    expect(estimateIpapiRiskScore({})).toBe(0);
    expect(estimateIpapiRiskScore({ is_vpn: true })).toBe(45);
    expect(
      estimateIpapiRiskScore({
        is_tor: true,
        is_proxy: true,
        is_vpn: true,
        is_datacenter: true,
        is_abuser: true
      })
    ).toBe(100);
  });

  test('maps ipapi security flags and location into an estimated IP risk record', async () => {
    const result = await lookupIpapi('203.0.113.10', {
      now: () => 3_000,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          ip: '203.0.113.10',
          is_proxy: false,
          is_vpn: true,
          is_tor: false,
          is_datacenter: true,
          is_abuser: true,
          company: { name: 'Example Network' },
          asn: { org: 'Example ASN' },
          location: {
            country: 'Japan',
            country_code: 'JP',
            state: 'Tokyo',
            city: 'Tokyo',
            latitude: 35.6895,
            longitude: 139.6917
          }
        })
      })
    });

    expect(result).toEqual({
      ip: '203.0.113.10',
      checkedAt: 3_000,
      source: 'ipapi.is',
      riskScore: 100,
      riskScoreKind: 'estimated',
      fraudScore: 100,
      riskLabel: 'high',
      ispName: 'Example ASN',
      organizationName: 'Example Network',
      geoLocation: {
        countryName: 'Japan',
        countryCode: 'JP',
        stateProvince: 'Tokyo',
        districtCounty: null,
        city: 'Tokyo',
        postalCode: null,
        latitude: 35.6895,
        longitude: 139.6917,
        display: 'Japan Tokyo'
      },
      proxyFlags: {
        proxy: false,
        vpn: true,
        tor: false,
        datacenter: true,
        abuser: true
      },
      lookupUrl: 'https://api.ipapi.is/?q=203.0.113.10',
      providerError: null,
      errorKind: null
    });
  });

  test('reports ipapi JSON errors as provider errors', async () => {
    const result = await lookupIpapi('203.0.113.10', {
      now: () => 4_000,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ error: true, reason: 'Rate limited' })
      })
    });

    expect(result).toMatchObject({
      source: 'ipapi.is',
      riskScore: null,
      providerError: {
        provider: 'ipapi.is',
        kind: 'rate_limited'
      },
      errorKind: 'ipapi_rate_limited'
    });
  });
});
