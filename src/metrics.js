export const MAX_HISTORY = 100;
export const FIRST_BYTE_WAIT_MS = 30_000;
export const LONG_RESPONSE_MS = 180_000;

export function createInteraction({
  id,
  startedAt = Date.now(),
  transport = 'fetch',
  endpointType = 'chatgpt'
} = {}) {
  return {
    id: id || createId(startedAt),
    startedAt,
    firstByteAt: null,
    completedAt: null,
    failedAt: null,
    transport,
    endpointType,
    status: 'pending',
    errorKind: null
  };
}

export function markFirstByte(record, firstByteAt = Date.now()) {
  if (!record || record.status === 'completed' || record.status === 'failed') {
    return record;
  }

  return {
    ...record,
    firstByteAt: record.firstByteAt ?? firstByteAt,
    status: 'streaming'
  };
}

export function completeInteraction(record, completedAt = Date.now()) {
  return {
    ...record,
    firstByteAt: record.firstByteAt ?? completedAt,
    completedAt,
    failedAt: null,
    status: 'completed',
    errorKind: null
  };
}

export function failInteraction(record, failedAt = Date.now(), errorKind = 'unknown_error') {
  return {
    ...record,
    failedAt,
    completedAt: null,
    status: 'failed',
    errorKind
  };
}

export function getLatency(record, now = Date.now()) {
  const firstByteMs = isNumber(record.firstByteAt) ? record.firstByteAt - record.startedAt : null;
  const generationMs =
    isNumber(record.firstByteAt) && isNumber(record.completedAt)
      ? record.completedAt - record.firstByteAt
      : null;

  const endAt = record.completedAt ?? record.failedAt ?? null;
  const totalMs = isNumber(endAt) ? endAt - record.startedAt : null;
  const pendingElapsedMs = now - record.startedAt;
  const isFinished = record.status === 'completed' || record.status === 'failed';

  return {
    firstByteMs,
    generationMs,
    totalMs,
    waitingForFirstByte:
      !isFinished && !isNumber(record.firstByteAt) && pendingElapsedMs > FIRST_BYTE_WAIT_MS,
    longResponse: !isFinished && pendingElapsedMs > LONG_RESPONSE_MS
  };
}

export function summarizeHistory(records = []) {
  const completedLatencies = records
    .map((record) => ({ record, latency: getLatency(record) }))
    .filter(({ record, latency }) => record.status === 'completed' && isNumber(latency.totalMs));

  const totalValues = completedLatencies.map(({ latency }) => latency.totalMs);
  const firstByteValues = completedLatencies
    .map(({ latency }) => latency.firstByteMs)
    .filter(isNumber);

  return {
    completedCount: completedLatencies.length,
    averageTotalMs: average(totalValues),
    medianTotalMs: median(totalValues),
    maxTotalMs: totalValues.length > 0 ? Math.max(...totalValues) : null,
    averageFirstByteMs: average(firstByteValues)
  };
}

export function trimHistory(records = [], limit = MAX_HISTORY) {
  return records.slice(Math.max(0, records.length - limit));
}

function average(values) {
  if (values.length === 0) {
    return null;
  }

  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function median(values) {
  if (values.length === 0) {
    return null;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 1) {
    return sorted[middle];
  }

  return Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

function isNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function createId(seed) {
  const random =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `crm-${seed}-${random}`;
}
