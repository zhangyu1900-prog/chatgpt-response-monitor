import { describe, expect, test } from 'vitest';
import { applyInteractionEvent, buildIpRiskRecord } from '../src/background-state.js';

describe('background state helpers', () => {
  test('applies interaction lifecycle events without retaining content fields', () => {
    let history = applyInteractionEvent([], {
      type: 'started',
      id: 'abc',
      at: 1_000,
      transport: 'fetch',
      prompt: 'do not store me',
      requestBody: '{"secret":true}'
    });

    history = applyInteractionEvent(history, {
      type: 'firstByte',
      id: 'abc',
      at: 1_400,
      responseText: 'do not store me either'
    });

    history = applyInteractionEvent(history, {
      type: 'completed',
      id: 'abc',
      at: 3_000,
      responseBody: 'nope'
    });

    expect(history).toEqual([
      {
        id: 'abc',
        startedAt: 1_000,
        firstByteAt: 1_400,
        completedAt: 3_000,
        failedAt: null,
        transport: 'fetch',
        endpointType: 'chatgpt',
        status: 'completed',
        errorKind: null
      }
    ]);
    expect(JSON.stringify(history)).not.toContain('do not store');
    expect(JSON.stringify(history)).not.toContain('secret');
  });

  test('records failed events with an error category only', () => {
    const history = applyInteractionEvent(
      [
        {
          id: 'abc',
          startedAt: 1_000,
          firstByteAt: null,
          completedAt: null,
          failedAt: null,
          transport: 'xhr',
          endpointType: 'chatgpt',
          status: 'pending',
          errorKind: null
        }
      ],
      { type: 'failed', id: 'abc', at: 2_000, errorKind: 'network_error', stack: 'private' }
    );

    expect(history[0]).toMatchObject({
      failedAt: 2_000,
      status: 'failed',
      errorKind: 'network_error'
    });
    expect(JSON.stringify(history)).not.toContain('private');
  });

  test('combines public IP and provider risk metadata', () => {
    const record = buildIpRiskRecord(
      { ip: '203.0.113.10', checkedAt: 1_000, source: 'api.ipify.org', errorKind: null },
      {
        ip: '203.0.113.10',
        checkedAt: 1_100,
        source: 'proxycheck.io',
        riskScore: 12,
        riskScoreKind: 'provider',
        fraudScore: 12,
        riskLabel: 'low',
        ispName: 'Example ISP',
        organizationName: 'Example Org',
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
        proxyFlags: { proxy: false, vpn: true, tor: false, datacenter: false, abuser: false },
        lookupUrl: 'https://proxycheck.io/v3/203.0.113.10?vpn=1&asn=1&risk=1',
        providerError: null,
        errorKind: null
      }
    );

    expect(record).toEqual({
      ip: '203.0.113.10',
      checkedAt: 1_100,
      source: 'proxycheck.io',
      ipSource: 'api.ipify.org',
      riskScore: 12,
      riskScoreKind: 'provider',
      fraudScore: 12,
      riskLabel: 'low',
      ispName: 'Example ISP',
      organizationName: 'Example Org',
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
      proxyFlags: { proxy: false, vpn: true, tor: false, datacenter: false, abuser: false },
      lookupUrl: 'https://proxycheck.io/v3/203.0.113.10?vpn=1&asn=1&risk=1',
      providerError: null,
      errorKind: null
    });
  });

  test('keeps previous usable provider result when a refresh is rate limited', () => {
    const previous = {
      ip: '203.0.113.10',
      checkedAt: 1_000,
      source: 'proxycheck.io',
      ipSource: 'api.ipify.org',
      riskScore: 12,
      riskScoreKind: 'provider',
      fraudScore: 12,
      riskLabel: 'low',
      ispName: 'Example ISP',
      organizationName: null,
      geoLocation: null,
      proxyFlags: { proxy: false, vpn: false, tor: false, datacenter: false, abuser: false },
      lookupUrl: 'https://proxycheck.io/v3/203.0.113.10?vpn=1&asn=1&risk=1',
      providerError: null,
      errorKind: null
    };

    const record = buildIpRiskRecord(
      { ip: '203.0.113.10', checkedAt: 2_000, source: 'api.ipify.org', errorKind: null },
      {
        ip: '203.0.113.10',
        checkedAt: 2_100,
        source: 'proxycheck.io',
        riskScore: null,
        riskScoreKind: null,
        fraudScore: null,
        providerError: { provider: 'proxycheck.io', kind: 'rate_limited', message: null },
        errorKind: 'proxycheck_rate_limited'
      },
      previous
    );

    expect(record).toMatchObject({
      ip: '203.0.113.10',
      checkedAt: 2_100,
      source: 'proxycheck.io',
      ipSource: 'api.ipify.org',
      riskScore: 12,
      fraudScore: 12,
      providerError: { provider: 'proxycheck.io', kind: 'rate_limited' },
      errorKind: 'proxycheck_rate_limited'
    });
  });

  test('keeps IP lookup failures metadata-only', () => {
    expect(
      buildIpRiskRecord({
        ip: null,
        checkedAt: 1_000,
        source: null,
        errorKind: 'ip_lookup_failed'
      })
    ).toEqual({
      ip: null,
      checkedAt: 1_000,
      source: null,
      ipSource: null,
      riskScore: null,
      riskScoreKind: null,
      fraudScore: null,
      riskLabel: null,
      ispName: null,
      organizationName: null,
      geoLocation: null,
      proxyFlags: { proxy: false, vpn: false, tor: false, datacenter: false, abuser: false },
      lookupUrl: null,
      providerError: null,
      errorKind: 'ip_lookup_failed'
    });
  });
});