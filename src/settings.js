export function sanitizeSettings(settings = {}) {
  return {
    proxycheckApiKey: sanitizeProxycheckApiKey(settings.proxycheckApiKey)
  };
}

export function createPublicSettings(settings = {}) {
  const sanitized = sanitizeSettings(settings);
  return {
    hasProxycheckApiKey: sanitized.proxycheckApiKey.length > 0
  };
}

function sanitizeProxycheckApiKey(value) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim().replace(/[^\w-]/g, '').slice(0, 120);
}
