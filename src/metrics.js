export const MAX_HISTORY = 100;
export const FIRST_BYTE_WAIT_MS = 30_000;
export const LONG_RESPONSE_MS = 180_000;
export const VPN_LATENCY_SAMPLE_SIZE = 20;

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
  const latestFirstByteValues = completedLatencies
    .map(({ latency }) => latency.firstByteMs)
    .filter(isNumber)
    .slice(-VPN_LATENCY_SAMPLE_SIZE);
  const p95FirstByteMs = percentileNearestRank(latestFirstByteValues, 95);

  return {
    completedCount: completedLatencies.length,
    averageTotalMs: average(totalValues),
    medianTotalMs: median(totalValues),
    maxTotalMs: totalValues.length > 0 ? Math.max(...totalValues) : null,
    averageFirstByteMs: average(firstByteValues),
    p50FirstByteMs: median(latestFirstByteValues),
    p95FirstByteMs,
    maxFirstByteMs:
      latestFirstByteValues.length > 0 ? Math.max(...latestFirstByteValues) : null,
    vpnLatencyMs: p95FirstByteMs,
    vpnLatencyQuality: classifyVpnLatency(p95FirstByteMs)
  };
}

export function trimHistory(records = [], limit = MAX_HISTORY) {
  return records.slice(Math.max(0, records.length - limit));
}

export function classifyVpnLatency(firstByteP95Ms) {
  if (!isNumber(firstByteP95Ms)) {
    return {
      level: 'unknown',
      color: 'gray',
      label: '暂无数据',
      tooltip: '还没有可用于评估 VPN 延迟质量的已完成首响记录。'
    };
  }

  if (firstByteP95Ms < 2_000) {
    return {
      level: 'good',
      color: 'green',
      label: '良好',
      tooltip: '绿色：最近 20 次 ChatGPT 首响 P95 小于 2 秒，VPN 访问延迟较好。'
    };
  }

  if (firstByteP95Ms <= 5_000) {
    return {
      level: 'moderate',
      color: 'yellow',
      label: '一般',
      tooltip: '黄色：最近 20 次 ChatGPT 首响 P95 为 2 到 5 秒，VPN 访问延迟一般。'
    };
  }

  return {
    level: 'poor',
    color: 'red',
    label: '偏高',
    tooltip: '红色：最近 20 次 ChatGPT 首响 P95 超过 5 秒，VPN 访问延迟偏高。'
  };
}

export function classifyIpRiskScore(riskScore, { riskScoreKind = 'provider', providerError = null } = {}) {
  if (!isNumber(riskScore)) {
    return {
      level: 'unknown',
      color: 'gray',
      symbol: '?',
      label: providerError?.kind === 'rate_limited' ? '额度受限' : '未知',
      tooltip: formatIpRiskUnavailableTooltip(providerError)
    };
  }

  const scoreName = riskScoreKind === 'estimated' ? '估算 IP 风险分' : 'IP 风险分';

  if (riskScore <= 30) {
    return {
      level: 'low',
      color: 'green',
      symbol: '✓',
      label: '低',
      tooltip: `绿色对号：${scoreName} 0-30，风险较低。`
    };
  }

  if (riskScore <= 70) {
    return {
      level: 'medium',
      color: 'yellow',
      symbol: '?',
      label: '中',
      tooltip: `黄色问号：${scoreName} 31-70，风险中等。`
    };
  }

  return {
    level: 'high',
    color: 'red',
    symbol: '!',
    label: '高',
    tooltip: `红色叹号：${scoreName} 71-100，风险较高。`
  };
}

export function classifyFraudScore(fraudScore) {
  return classifyIpRiskScore(fraudScore);
}

function formatIpRiskUnavailableTooltip(providerError) {
  if (providerError?.kind === 'rate_limited') {
    return 'IP 风险数据源免费额度受限，当前保留上一次可用结果或显示未知。';
  }
  if (providerError?.kind === 'forbidden') {
    return 'IP 风险数据源拒绝了本次请求。';
  }
  if (providerError?.kind === 'network_error') {
    return 'IP 风险数据源网络请求失败。';
  }
  return 'IP 风险分暂不可用。';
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

function percentileNearestRank(values, percentile) {
  if (values.length === 0) {
    return null;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((percentile / 100) * sorted.length);
  return sorted[Math.min(sorted.length - 1, Math.max(0, rank - 1))];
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
