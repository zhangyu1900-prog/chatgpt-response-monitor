import {
  completeInteraction,
  createInteraction,
  failInteraction,
  markFirstByte,
  trimHistory
} from './metrics.js';

export function applyInteractionEvent(history = [], event) {
  if (!event || !event.id) {
    return history;
  }

  if (event.type === 'started') {
    return trimHistory([
      ...history.filter((record) => record.id !== event.id),
      createInteraction({
        id: event.id,
        startedAt: event.at,
        transport: normalizeTransport(event.transport)
      })
    ]);
  }

  const index = history.findIndex((record) => record.id === event.id);
  if (index === -1) {
    return history;
  }

  const next = [...history];
  const record = next[index];

  if (event.type === 'firstByte') {
    next[index] = markFirstByte(record, event.at);
  } else if (event.type === 'completed') {
    next[index] = completeInteraction(record, event.at);
  } else if (event.type === 'failed') {
    next[index] = failInteraction(record, event.at, event.errorKind || 'unknown_error');
  }

  return trimHistory(next);
}

export function buildIpRiskRecord(ipRecord, scamalyticsRecord = null) {
  if (!ipRecord?.ip) {
    return {
      ip: null,
      checkedAt: ipRecord?.checkedAt ?? Date.now(),
      source: ipRecord?.source ?? null,
      fraudScore: null,
      riskLabel: null,
      ispName: null,
      organizationName: null,
      geoLocation: null,
      proxyFlags: { proxy: false, vpn: false, tor: false },
      lookupUrl: null,
      errorKind: ipRecord?.errorKind ?? 'ip_lookup_failed'
    };
  }

  return {
    ip: ipRecord.ip,
    checkedAt: scamalyticsRecord?.checkedAt ?? ipRecord.checkedAt,
    source: ipRecord.source,
    fraudScore: scamalyticsRecord?.fraudScore ?? null,
    riskLabel: scamalyticsRecord?.riskLabel ?? null,
    ispName: scamalyticsRecord?.ispName ?? null,
    organizationName: scamalyticsRecord?.organizationName ?? null,
    geoLocation: scamalyticsRecord?.geoLocation ?? null,
    proxyFlags: scamalyticsRecord?.proxyFlags ?? { proxy: false, vpn: false, tor: false },
    lookupUrl: scamalyticsRecord?.lookupUrl ?? null,
    errorKind: scamalyticsRecord?.errorKind ?? ipRecord.errorKind ?? null
  };
}

function normalizeTransport(value) {
  return ['fetch', 'xhr', 'websocket'].includes(value) ? value : 'fetch';
}
