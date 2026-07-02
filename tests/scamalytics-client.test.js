import { describe, expect, test } from 'vitest';
import {
  buildLookupUrl,
  lookupScamalytics,
  parseScamalyticsHtml
} from '../src/scamalytics-client.js';

describe('scamalytics client', () => {
  test('builds the public Scamalytics IP lookup URL', () => {
    expect(buildLookupUrl('203.0.113.10')).toBe('https://scamalytics.com/ip/203.0.113.10');
  });

  test('parses fraud score, risk label, ISP, organization, and proxy flags', () => {
    const html = `
      <main>
        <div>Fraud Score: 72</div>
        <div>Risk Label: high risk</div>
        <div>ISP Name: Example ISP</div>
        <div>Organization Name: Example Org</div>
        <div>Country Name: Japan</div>
        <div>Country Code: JP</div>
        <div>State / Province: Tokyo</div>
        <div>District / County: Shinjuku</div>
        <div>City: Tokyo</div>
        <div>Postal Code: 160-0022</div>
        <div>Latitude: 35.6895</div>
        <div>Longitude: 139.6917</div>
        <div>Proxy: yes</div>
        <div>VPN: No</div>
        <div>Tor: yes</div>
      </main>
    `;

    expect(parseScamalyticsHtml(html, '203.0.113.10', 1_234)).toEqual({
      ip: '203.0.113.10',
      checkedAt: 1_234,
      fraudScore: 72,
      riskLabel: 'high risk',
      ispName: 'Example ISP',
      organizationName: 'Example Org',
      geoLocation: {
        countryName: 'Japan',
        countryCode: 'JP',
        stateProvince: 'Tokyo',
        districtCounty: 'Shinjuku',
        city: 'Tokyo',
        postalCode: '160-0022',
        latitude: 35.6895,
        longitude: 139.6917,
        display: 'Japan Tokyo'
      },
      proxyFlags: {
        proxy: true,
        vpn: false,
        tor: true
      },
      lookupUrl: 'https://scamalytics.com/ip/203.0.113.10',
      errorKind: null
    });
  });

  test('parses table-like label and value markup', () => {
    const html = `
      <table>
        <tr><th>Fraud Score</th><td>8</td></tr>
        <tr><th>Risk</th><td>low risk</td></tr>
        <tr><th>ISP</th><td>Example Broadband</td></tr>
        <tr><th>Organization</th><td>Example Network</td></tr>
        <tr><th>Country Name</th><td>United States</td></tr>
        <tr><th>Country Code</th><td>US</td></tr>
        <tr><th>State / Province</th><td>California</td></tr>
        <tr><th>City</th><td>Mountain View</td></tr>
        <tr><th>Latitude</th><td>37.386</td></tr>
        <tr><th>Longitude</th><td>-122.0838</td></tr>
        <tr><th>VPN</th><td>yes</td></tr>
      </table>
    `;

    expect(parseScamalyticsHtml(html, '203.0.113.14', 5_000)).toMatchObject({
      fraudScore: 8,
      riskLabel: 'low risk',
      ispName: 'Example Broadband',
      organizationName: 'Example Network',
      geoLocation: {
        countryName: 'United States',
        countryCode: 'US',
        stateProvince: 'California',
        districtCounty: null,
        city: 'Mountain View',
        postalCode: null,
        latitude: 37.386,
        longitude: -122.0838,
        display: 'United States Mountain View'
      },
      proxyFlags: {
        vpn: true
      },
      errorKind: null
    });
  });

  test('reports missing fraud score without throwing', () => {
    const result = parseScamalyticsHtml('<div>ISP Name: Example ISP</div>', '203.0.113.11', 2_000);

    expect(result).toMatchObject({
      ip: '203.0.113.11',
      fraudScore: null,
      geoLocation: null,
      errorKind: 'fraud_score_missing'
    });
  });

  test('returns unavailable metadata when lookup receives a forbidden response', async () => {
    const result = await lookupScamalytics('203.0.113.12', {
      fetchImpl: async () => ({ ok: false, status: 403, text: async () => '' }),
      now: () => 3_000
    });

    expect(result).toMatchObject({
      ip: '203.0.113.12',
      checkedAt: 3_000,
      fraudScore: null,
      errorKind: 'scamalytics_http_403'
    });
  });

  test('returns unavailable metadata when lookup throws a network error', async () => {
    const result = await lookupScamalytics('203.0.113.13', {
      fetchImpl: async () => {
        throw new Error('offline');
      },
      now: () => 4_000
    });

    expect(result).toMatchObject({
      ip: '203.0.113.13',
      checkedAt: 4_000,
      fraudScore: null,
      errorKind: 'scamalytics_network_error'
    });
  });
});
