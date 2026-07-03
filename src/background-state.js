import {
  completeInteraction,
  createInteraction,
  failInteraction,
  markFirstByte,
  trimHistory
} from './metrics.js';
import { classifyRiskLabel, defaultProxyFlags } from './ip-risk-record.js';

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

export function buildIpRiskRecord(ipRecord, providerRecord = null, previousRecord = null) {
  if (!ipRecord?.ip) {
    return {
      ip: null,
      checkedAt: ipRecord?.checkedAt ?? Date.now(),
      source: null,
      ipSource: ipRecord?.source ?? null,
      riskScore: null,
      riskScoreKind: null,
      fraudScore: null,
      riskLabel: null,
      ispName: null,
      organizationName: null,
      geoLocation: null,
      proxyFlags: defaultProxyFlags(),
      lookupUrl: null,
      providerError: null,
      errorKind: ipRecord?.errorKind ?? 'ip_lookup_failed'
    };
  }

  if (shouldKeepPreviousRecord(ipRecord, providerRecord, previousRecord)) {
    return {
      ...previousRecord,
      checkedAt: providerRecord.checkedAt ?? ipRecord.checkedAt,
      ipSource: ipRecord.source ?? previousRecord.ipSource ?? null,
      providerError: providerRecord.providerError ?? null,
      errorKind: providerRecord.errorKind
    };
  }

  const riskScore = providerRecord?.riskScore ?? providerRecord?.fraudScore ?? null;
  const fraudScore = providerRecord?.fraudScore ?? riskScore;

  return {
    ip: ipRecord.ip,
    checkedAt: providerRecord?.checkedAt ?? ipRecord.checkedAt,
    source: providerRecord?.source ?? ipRecord.source ?? null,
    ipSource: ipRecord.source ?? null,
    riskScore,
    riskScoreKind: providerRecord?.riskScoreKind ?? (riskScore === null ? null : 'provider'),
    fraudScore,
    riskLabel: providerRecord?.riskLabel ?? classifyRiskLabel(riskScore),
    ispName: providerRecord?.ispName ?? null,
    organizationName: providerRecord?.organizationName ?? null,
    geoLocation: providerRecord?.geoLocation ?? null,
    proxyFlags: {
      ...defaultProxyFlags(),
      ...(providerRecord?.proxyFlags ?? {})
    },
    lookupUrl: providerRecord?.lookupUrl ?? null,
    providerError: providerRecord?.providerError ?? null,
    errorKind: providerRecord?.errorKind ?? ipRecord.errorKind ?? null
  };
}

function shouldKeepPreviousRecord(ipRecord, providerRecord, previousRecord) {
  return Boolean(
    ipRecord?.ip &&
      providerRecord?.providerError?.kind === 'rate_limited' &&
      previousRecord?.ip === ipRecord.ip &&
      Number.isFinite(previousRecord.riskScore)
  );
}

function normalizeTransport(value) {
  return ['fetch', 'xhr', 'websocket'].includes(value) ? value : 'fetch';
}