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

const PROVIDER = 'ipapi.is';
const PROVIDER_PREFIX = 'ipapi';
const BASE_URL = 'https://api.ipapi.is/';

export function buildIpapiUrl(ip) {
  const url = new URL(BASE_URL);
  url.searchParams.set('q', ip);
  return url.toString();
}

export function estimateIpapiRiskScore(flags = {}) {
  let score = 0;
  if (toBoolean(flags.is_tor)) score += 90;
  if (toBoolean(flags.is_proxy)) score += 70;
  if (toBoolean(flags.is_vpn)) score += 45;
  if (toBoolean(flags.is_datacenter)) score += 25;
  if (toBoolean(flags.is_abuser)) score += 40;
  return clampScore(score) ?? 0;
}

export async function lookupIpapi(ip, { fetchImpl = globalThis.fetch, now = Date.now } = {}) {
  const checkedAt = now();
  const lookupUrl = buildIpapiUrl(ip);

  try {
    const response = await fetchImpl(lookupUrl, { cache: 'no-store' });
    const data = await readJsonResponse(response);

    if (!response.ok) {
      return createHttpError(ip, checkedAt, lookupUrl, response.status, data);
    }

    if (data?.error) {
      return createProviderStatusError(ip, checkedAt, lookupUrl, data);
    }

    return parseIpapiResponse(data, ip, checkedAt, lookupUrl);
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

function parseIpapiResponse(data, ip, checkedAt, lookupUrl) {
  const riskScore = estimateIpapiRiskScore(data);
  return buildIpRiskResult({
    ip: data?.ip ?? ip,
    checkedAt,
    source: PROVIDER,
    riskScore,
    riskScoreKind: 'estimated',
    ispName: data?.asn?.org ?? data?.asn?.name ?? null,
    organizationName: data?.company?.name ?? data?.company?.domain ?? null,
    geoLocation: parseIpapiLocation(data),
    proxyFlags: {
      proxy: toBoolean(data?.is_proxy),
      vpn: toBoolean(data?.is_vpn),
      tor: toBoolean(data?.is_tor),
      datacenter: toBoolean(data?.is_datacenter),
      abuser: toBoolean(data?.is_abuser)
    },
    lookupUrl
  });
}

function parseIpapiLocation(data) {
  const location = data?.location ?? {};
  return buildGeoLocation({
    countryName: location.country ?? data?.country,
    countryCode: location.country_code ?? data?.country_code,
    stateProvince: location.state ?? location.region ?? data?.state,
    city: location.city ?? data?.city,
    latitude: location.latitude ?? data?.latitude,
    longitude: location.longitude ?? data?.longitude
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
    providerError: createProviderError(PROVIDER, providerKind, data?.message ?? data?.reason)
  });
}

function createProviderStatusError(ip, checkedAt, lookupUrl, data) {
  const message = data?.reason ?? data?.message ?? data?.error;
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
