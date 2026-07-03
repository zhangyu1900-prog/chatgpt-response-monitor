import { createProviderError, createUnavailableIpRisk } from './ip-risk-record.js';
import { lookupIpapi } from './providers/ipapi-client.js';
import { lookupProxycheck } from './providers/proxycheck-client.js';

export async function lookupIpRisk(
  ip,
  { fetchImpl = globalThis.fetch, now = Date.now, proxycheckApiKey = null } = {}
) {
  const proxycheckResult = await lookupProxycheck(ip, {
    fetchImpl,
    now,
    apiKey: proxycheckApiKey
  });

  if (!proxycheckResult.errorKind) {
    return proxycheckResult;
  }

  const ipapiResult = await lookupIpapi(ip, { fetchImpl, now });
  if (!ipapiResult.errorKind) {
    return {
      ...ipapiResult,
      providerError: proxycheckResult.providerError
    };
  }

  return createUnavailableIpRisk({
    ip,
    checkedAt: ipapiResult.checkedAt ?? proxycheckResult.checkedAt ?? now(),
    errorKind: pickCombinedErrorKind(proxycheckResult, ipapiResult),
    providerError: createCombinedProviderError(proxycheckResult, ipapiResult)
  });
}

function pickCombinedErrorKind(primaryResult, fallbackResult) {
  if (primaryResult?.providerError?.kind === 'rate_limited') {
    return primaryResult.errorKind ?? 'ip_risk_rate_limited';
  }
  if (primaryResult?.providerError?.kind === 'forbidden') {
    return primaryResult.errorKind ?? 'ip_risk_forbidden';
  }
  if (fallbackResult?.providerError?.kind === 'rate_limited') {
    return fallbackResult.errorKind ?? 'ip_risk_rate_limited';
  }
  if (fallbackResult?.providerError?.kind === 'forbidden') {
    return fallbackResult.errorKind ?? 'ip_risk_forbidden';
  }
  return 'ip_risk_lookup_failed';
}

function createCombinedProviderError(primaryResult, fallbackResult) {
  const message = buildCombinedProviderErrorMessage(primaryResult, fallbackResult);
  const primaryKind = primaryResult?.providerError?.kind;
  const fallbackKind = fallbackResult?.providerError?.kind;

  if (primaryKind === 'rate_limited' || primaryKind === 'forbidden') {
    return createProviderError(primaryResult.providerError.provider, primaryKind, message);
  }
  if (fallbackKind === 'rate_limited' || fallbackKind === 'forbidden') {
    return createProviderError(fallbackResult.providerError.provider, fallbackKind, message);
  }

  return createProviderError('ip-risk-service', 'all_providers_failed', message);
}

function buildCombinedProviderErrorMessage(primaryResult, fallbackResult) {
  return [primaryResult?.errorKind, fallbackResult?.errorKind].filter(Boolean).join('; ');
}
