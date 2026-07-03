export function createUnavailableIpRisk({
  ip,
  checkedAt = Date.now(),
  source = null,
  lookupUrl = null,
  errorKind = 'ip_risk_lookup_failed',
  providerError = null
} = {}) {
  return {
    ip: ip ?? null,
    checkedAt,
    source,
    riskScore: null,
    riskScoreKind: null,
    fraudScore: null,
    riskLabel: null,
    ispName: null,
    organizationName: null,
    geoLocation: null,
    proxyFlags: defaultProxyFlags(),
    lookupUrl,
    providerError,
    errorKind
  };
}

export function buildIpRiskResult({
  ip,
  checkedAt,
  source,
  riskScore,
  riskScoreKind,
  ispName = null,
  organizationName = null,
  geoLocation = null,
  proxyFlags = defaultProxyFlags(),
  lookupUrl,
  providerError = null
}) {
  const normalizedScore = toNumber(riskScore);

  return {
    ip,
    checkedAt,
    source,
    riskScore: normalizedScore,
    riskScoreKind,
    fraudScore: normalizedScore,
    riskLabel: classifyRiskLabel(normalizedScore),
    ispName: cleanString(ispName),
    organizationName: cleanString(organizationName),
    geoLocation,
    proxyFlags: {
      ...defaultProxyFlags(),
      ...proxyFlags
    },
    lookupUrl,
    providerError,
    errorKind: null
  };
}

export function defaultProxyFlags() {
  return {
    proxy: false,
    vpn: false,
    tor: false,
    datacenter: false,
    abuser: false
  };
}

export function classifyRiskLabel(score) {
  const normalizedScore = toNumber(score);
  if (normalizedScore === null) {
    return null;
  }
  if (normalizedScore <= 30) {
    return 'low';
  }
  if (normalizedScore <= 70) {
    return 'medium';
  }
  return 'high';
}

export function buildGeoLocation({
  countryName = null,
  countryCode = null,
  stateProvince = null,
  districtCounty = null,
  city = null,
  postalCode = null,
  latitude = null,
  longitude = null
} = {}) {
  const geoLocation = {
    countryName: cleanString(countryName),
    countryCode: cleanString(countryCode),
    stateProvince: cleanString(stateProvince),
    districtCounty: cleanString(districtCounty),
    city: cleanString(city),
    postalCode: cleanString(postalCode),
    latitude: toNumber(latitude),
    longitude: toNumber(longitude)
  };

  const hasLocation = Object.values(geoLocation).some((value) => value !== null);
  if (!hasLocation) {
    return null;
  }

  return {
    ...geoLocation,
    display: buildGeoDisplay(geoLocation)
  };
}

export function createProviderError(provider, kind, message = null) {
  return {
    provider,
    kind,
    message: cleanString(message)
  };
}

export function providerHttpErrorKind(providerPrefix, status) {
  if (status === 429) {
    return {
      errorKind: `${providerPrefix}_rate_limited`,
      providerKind: 'rate_limited'
    };
  }
  if (status === 401 || status === 403) {
    return {
      errorKind: `${providerPrefix}_forbidden`,
      providerKind: 'forbidden'
    };
  }

  return {
    errorKind: `${providerPrefix}_http_${status}`,
    providerKind: 'http_error'
  };
}

export function toBoolean(value) {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    return value !== 0;
  }
  if (typeof value === 'string') {
    return /^(yes|true|1|detected|vpn|proxy|tor)$/i.test(value.trim());
  }
  return false;
}

export function toNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function clampScore(value) {
  const score = toNumber(value);
  if (score === null) {
    return null;
  }
  return Math.min(100, Math.max(0, Math.round(score)));
}

export function cleanString(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

export async function readJsonResponse(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function buildGeoDisplay(geoLocation) {
  const parts = [
    geoLocation.countryName,
    geoLocation.city || geoLocation.stateProvince || geoLocation.districtCounty
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(' ') : null;
}
