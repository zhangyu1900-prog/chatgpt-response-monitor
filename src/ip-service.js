export const IP_SERVICES = [
  {
    source: 'api.ipify.org',
    url: 'https://api.ipify.org?format=json'
  },
  {
    source: 'api64.ipify.org',
    url: 'https://api64.ipify.org?format=json'
  }
];

export async function fetchPublicIp({ fetchImpl = globalThis.fetch, now = Date.now } = {}) {
  const checkedAt = now();

  for (const service of IP_SERVICES) {
    try {
      const response = await fetchImpl(service.url, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const body = await response.json();
      if (!body || typeof body.ip !== 'string' || body.ip.trim() === '') {
        throw new Error('Missing IP in response');
      }

      return {
        ip: body.ip.trim(),
        checkedAt,
        source: service.source,
        errorKind: null
      };
    } catch {
      // Try the next provider. The caller only needs metadata, not the thrown details.
    }
  }

  return {
    ip: null,
    checkedAt,
    source: null,
    errorKind: 'ip_lookup_failed'
  };
}
