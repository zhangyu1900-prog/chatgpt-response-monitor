import {
  buildGeoLocation,
  buildIpRiskResult,
  clampScore,
  createProviderError,
  createUnavailableIpRisk,
  providerHttpErrorKind,
  readJsonResponse,
  toBoolean
} from '../ip-risk-record.js';

const PROVIDER = 'proxycheck.io';
const PROVIDER_PREFIX = 'proxycheck';
const BASE_URL = 'https://proxycheck.io/v3';

export function buildProxycheckUrl(ip, { apiKey = null } = {}) {
  const url = new URL(`${BASE_URL}/${encodeURIComponent(ip)}`);
  url.searchParams.set('vpn', '1');
  url.searchParams.set('asn', '1');
  url.searchParams.set('risk', '1');
  if (apiKey) {
    url.searchParams.set('key', apiKey);
  }
  return url.toString();
}

export async function lookupProxycheck(
  ip,
  { fetchImpl = globalThis.fetch, now = Date.now, apiKey = null } = {}
) {
  const checkedAt = now();
  const lookupUrl = buildProxycheckUrl(ip, { apiKey });

  try {
    const response = await fetchImpl(lookupUrl, { cache: 'no-store' });
    const data = await readJsonResponse(response);

    if (!response.ok) {
      return createHttpError(ip, checkedAt, lookupUrl, response.status, data);
    }

    if (isProviderError(data)) {
      return createProviderStatusError(ip, checkedAt, lookupUrl, data);
    }

    return parseProxycheckResponse(data, ip, checkedAt, lookupUrl);
  } catch {
    return createUnavailableIpRisk({
      ip,
      checkedAt,
      source: PROVIDER,
      lookupUrl,
      errorKind: `${PROVIDER_PREFIX}_network_error`,
      providerError: createProviderError(PROVIDER, 'network_error')
    });
  }
}

function parseProxycheckResponse(data, ip, checkedAt, lookupUrl) {
  const record = pickProxycheckRecord(data, ip);
  const detections = record?.detections ?? data?.detections ?? {};
  const network = record?.network ?? data?.network ?? {};
  const riskScore = clampScore(detections.risk ?? record?.risk ?? data?.risk);
  const type = record?.type ?? network.type ?? data?.type;

  return buildIpRiskResult({
    ip: record?.ip ?? data?.ip ?? ip,
    checkedAt,
    source: PROVIDER,
    riskScore: riskScore ?? 0,
    riskScoreKind: 'provider',
    ispName:
      record?.provider ??
      network.provider ??
      record?.asn?.provider ??
      data?.provider ??
      null,
    organizationName:
      record?.organisation ??
      record?.organization ??
      network.organisation ??
      network.organization ??
      record?.asn?.organisation ??
      record?.asn?.org ??
      data?.organisation ??
      data?.organization ??
      null,
    geoLocation: parseProxycheckLocation(record ?? data),
    proxyFlags: {
      proxy: toBoolean(detections.proxy) || toBoolean(record?.proxy ?? data?.proxy),
      vpn: toBoolean(detections.vpn) || /^vpn$/i.test(String(type ?? '')),
      tor: toBoolean(detections.tor) || /^tor$/i.test(String(type ?? '')),
      datacenter:
        toBoolean(detections.datacenter) ||
        toBoolean(detections.hosting) ||
        /hosting|datacenter|server/i.test(String(type ?? '')),
      abuser: toBoolean(detections.compromised) || toBoolean(detections.scraper)
    },
    lookupUrl
  });
}

function pickProxycheckRecord(data, ip) {
  if (!data || typeof data !== 'object') {
    return {};
  }

  if (data[ip] && typeof data[ip] === 'object') {
    return data[ip];
  }

  if (data.result && typeof data.result === 'object') {
    return data.result;
  }

  return data;
}

function parseProxycheckLocation(record) {
  const location = record?.location ?? record ?? {};
  return buildGeoLocation({
    countryName: location.country_name ?? location.country ?? record?.country_name ?? record?.country,
    countryCode: location.country_code ?? location.countryCode ?? record?.country_code,
    stateProvince:
      location.region_name ??
      location.region ??
      location.state ??
      record?.region_name ??
      record?.region,
    city: location.city_name ?? location.city ?? record?.city_name ?? record?.city,
    postalCode: location.postal_code ?? location.postalCode ?? record?.postal_code,
    latitude: location.latitude ?? record?.latitude,
    longitude: location.longitude ?? record?.longitude
  });
}

function createHttpError(ip, checkedAt, lookupUrl, status, data) {
  const { errorKind, providerKind } = providerHttpErrorKind(PROVIDER_PREFIX, status);
  return createUnavailableIpRisk({
    ip,
    checkedAt,
    source: PROVIDER,
    lookupUrl,
    errorKind,
    providerError: createProviderError(PROVIDER, providerKind, data?.message ?? data?.error)
  });
}

function createProviderStatusError(ip, checkedAt, lookupUrl, data) {
  const message = data?.message ?? data?.error;
  const isRateLimited = /limit|rate/i.test(String(message ?? ''));
  const kind = isRateLimited ? 'rate_limited' : 'provider_error';

  return createUnavailableIpRisk({
    ip,
    checkedAt,
    source: PROVIDER,
    lookupUrl,
    errorKind: isRateLimited ? `${PROVIDER_PREFIX}_rate_limited` : `${PROVIDER_PREFIX}_error`,
    providerError: createProviderError(PROVIDER, kind, message)
  });
}

function isProviderError(data) {
  if (!data || typeof data !== 'object') {
    return false;
  }
  return ['warning', 'error', 'denied'].includes(String(data.status ?? '').toLowerCase());
}
