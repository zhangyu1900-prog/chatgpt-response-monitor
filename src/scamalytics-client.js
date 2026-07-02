export function buildLookupUrl(ip) {
  return `https://scamalytics.com/ip/${encodeURIComponent(ip)}`;
}

export async function lookupScamalytics(
  ip,
  { fetchImpl = globalThis.fetch, now = Date.now } = {}
) {
  const checkedAt = now();

  try {
    const response = await fetchImpl(buildLookupUrl(ip), { cache: 'no-store' });
    if (!response.ok) {
      return createUnavailableResult(ip, checkedAt, `scamalytics_http_${response.status}`);
    }

    return parseScamalyticsHtml(await response.text(), ip, checkedAt);
  } catch {
    return createUnavailableResult(ip, checkedAt, 'scamalytics_network_error');
  }
}

export function parseScamalyticsHtml(html, ip, checkedAt = Date.now()) {
  const text = htmlToText(html);
  const fraudScore = parseIntegerField(text, 'Fraud Score');
  const geoLocation = parseGeoLocation(text);

  return {
    ip,
    checkedAt,
    fraudScore,
    riskLabel: parseStringField(text, 'Risk Label') ?? parseStringField(text, 'Risk'),
    ispName: parseStringField(text, 'ISP Name') ?? parseStringField(text, 'ISP'),
    organizationName:
      parseStringField(text, 'Organization Name') ?? parseStringField(text, 'Organization'),
    geoLocation,
    proxyFlags: {
      proxy: parseBooleanField(text, 'Proxy'),
      vpn: parseBooleanField(text, 'VPN'),
      tor: parseBooleanField(text, 'Tor')
    },
    lookupUrl: buildLookupUrl(ip),
    errorKind: fraudScore === null ? 'fraud_score_missing' : null
  };
}

function createUnavailableResult(ip, checkedAt, errorKind) {
  return {
    ip,
    checkedAt,
    fraudScore: null,
    riskLabel: null,
    ispName: null,
    organizationName: null,
    geoLocation: null,
    proxyFlags: {
      proxy: false,
      vpn: false,
      tor: false
    },
    lookupUrl: buildLookupUrl(ip),
    errorKind
  };
}

function parseIntegerField(text, label) {
  const value = parseStringField(text, label);
  if (!value) {
    return null;
  }

  const match = value.match(/\d+/);
  return match ? Number.parseInt(match[0], 10) : null;
}

function parseStringField(text, label) {
  const pattern = new RegExp(`${escapeRegExp(label)}\\s*:?\\s*([^\\n]+)`, 'i');
  const match = text.match(pattern);
  return match ? cleanupValue(match[1]) : null;
}

function parseBooleanField(text, label) {
  const value = parseStringField(text, label);
  if (!value) {
    return false;
  }

  return /^(yes|true|detected|1)\b/i.test(value);
}

function parseGeoLocation(text) {
  const geoLocation = {
    countryName: parseStringField(text, 'Country Name'),
    countryCode: parseStringField(text, 'Country Code'),
    stateProvince: parseStringField(text, 'State / Province'),
    districtCounty: parseStringField(text, 'District / County'),
    city: parseStringField(text, 'City'),
    postalCode: parseStringField(text, 'Postal Code'),
    latitude: parseNumberField(text, 'Latitude'),
    longitude: parseNumberField(text, 'Longitude')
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

function parseNumberField(text, label) {
  const value = parseStringField(text, label);
  if (!value) {
    return null;
  }

  const match = value.match(/-?\d+(?:\.\d+)?/);
  return match ? Number.parseFloat(match[0]) : null;
}

function buildGeoDisplay(geoLocation) {
  const parts = [
    geoLocation.countryName,
    geoLocation.city || geoLocation.stateProvince || geoLocation.districtCounty
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(' ') : null;
}

function htmlToText(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, '\n')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s+/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function cleanupValue(value) {
  return value.replace(/\s+/g, ' ').trim();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
