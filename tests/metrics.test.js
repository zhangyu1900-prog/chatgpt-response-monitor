import { describe, expect, test } from 'vitest';
import {
  FIRST_BYTE_WAIT_MS,
  LONG_RESPONSE_MS,
  MAX_HISTORY,
  classifyFraudScore,
  classifyIpRiskScore,
  classifyVpnLatency,
  completeInteraction,
  createInteraction,
  failInteraction,
  getLatency,
  markFirstByte,
  summarizeHistory,
  trimHistory
} from '../src/metrics.js';

describe('metrics', () => {
  test('calculates first byte, generation, and total durations', () => {
    const started = createInteraction({ id: 'r1', startedAt: 1_000, transport: 'fetch' });
    const streaming = markFirstByte(started, 1_750);
    const completed = completeInteraction(streaming, 4_250);

    expect(getLatency(completed)).toEqual({
      firstByteMs: 750,
      generationMs: 2_500,
      totalMs: 3_250,
      waitingForFirstByte: false,
      longResponse: false
    });
  });

  test('marks pending requests as waiting after the first byte threshold', () => {
    const record = createInteraction({ id: 'pending', startedAt: 10_000, transport: 'xhr' });

    expect(getLatency(record, 10_000 + FIRST_BYTE_WAIT_MS + 1).waitingForFirstByte).toBe(true);
  });

  test('marks unfinished long responses after the long response threshold', () => {
    const record = markFirstByte(
      createInteraction({ id: 'long', startedAt: 0, transport: 'fetch' }),
      1_000
    );

    expect(getLatency(record, LONG_RESPONSE_MS + 1).longResponse).toBe(true);
  });

  test('records failed interactions without completion duration', () => {
    const record = failInteraction(
      createInteraction({ id: 'failed', startedAt: 1_000, transport: 'websocket' }),
      2_200,
      'network_error'
    );

    expect(record).toMatchObject({
      id: 'failed',
      failedAt: 2_200,
      status: 'failed',
      errorKind: 'network_error'
    });
    expect(getLatency(record)).toMatchObject({
      firstByteMs: null,
      generationMs: null,
      totalMs: 1_200
    });
  });

  test('summarizes only completed records', () => {
    const records = [
      completeInteraction(markFirstByte(createInteraction({ id: 'a', startedAt: 0 }), 100), 1_000),
      completeInteraction(markFirstByte(createInteraction({ id: 'b', startedAt: 0 }), 200), 2_000),
      completeInteraction(markFirstByte(createInteraction({ id: 'c', startedAt: 0 }), 300), 4_000),
      failInteraction(createInteraction({ id: 'd', startedAt: 0 }), 5_000, 'abort')
    ];

    expect(summarizeHistory(records)).toMatchObject({
      completedCount: 3,
      averageTotalMs: 2_333,
      medianTotalMs: 2_000,
      maxTotalMs: 4_000,
      averageFirstByteMs: 200,
      p50FirstByteMs: 200,
      p95FirstByteMs: 300,
      maxFirstByteMs: 300,
      vpnLatencyMs: 300,
      vpnLatencyQuality: {
        level: 'good',
        color: 'green'
      }
    });
  });

  test('summarizes VPN latency from the latest 20 completed first-byte samples', () => {
    const records = Array.from({ length: 25 }, (_, index) =>
      completeInteraction(
        markFirstByte(
          createInteraction({ id: `r${index}`, startedAt: index * 10_000 }),
          index * 10_000 + (index + 1) * 100
        ),
        index * 10_000 + 8_000
      )
    );

    expect(summarizeHistory(records)).toMatchObject({
      completedCount: 25,
      p50FirstByteMs: 1_550,
      p95FirstByteMs: 2_400,
      maxFirstByteMs: 2_500,
      vpnLatencyMs: 2_400,
      vpnLatencyQuality: {
        level: 'moderate',
        color: 'yellow'
      }
    });
  });

  test('classifies VPN latency quality with green yellow and red thresholds', () => {
    expect(classifyVpnLatency(null)).toMatchObject({ level: 'unknown', color: 'gray' });
    expect(classifyVpnLatency(1_999)).toMatchObject({ level: 'good', color: 'green' });
    expect(classifyVpnLatency(2_000)).toMatchObject({ level: 'moderate', color: 'yellow' });
    expect(classifyVpnLatency(5_000)).toMatchObject({ level: 'moderate', color: 'yellow' });
    expect(classifyVpnLatency(5_001)).toMatchObject({ level: 'poor', color: 'red' });
  });

  test('classifies fraud score risk with green yellow and red thresholds', () => {
    expect(classifyFraudScore(null)).toMatchObject({
      level: 'unknown',
      symbol: '?',
      color: 'gray'
    });
    expect(classifyFraudScore(30)).toMatchObject({
      level: 'low',
      symbol: '✓',
      color: 'green'
    });
    expect(classifyFraudScore(31)).toMatchObject({
      level: 'medium',
      symbol: '?',
      color: 'yellow'
    });
    expect(classifyFraudScore(70)).toMatchObject({
      level: 'medium',
      symbol: '?',
      color: 'yellow'
    });
    expect(classifyFraudScore(71)).toMatchObject({
      level: 'high',
      symbol: '!',
      color: 'red'
    });
  });
  test('classifies estimated IP risk score and provider errors', () => {
    expect(classifyIpRiskScore(45, { riskScoreKind: 'estimated' })).toMatchObject({
      level: 'medium',
      color: 'yellow',
      tooltip: '黄色问号：估算 IP 风险分 31-70，风险中等。'
    });
    expect(
      classifyIpRiskScore(null, {
        providerError: { provider: 'proxycheck.io', kind: 'rate_limited' }
      })
    ).toMatchObject({
      level: 'unknown',
      color: 'gray',
      label: '额度受限',
      tooltip: 'IP 风险数据源免费额度受限，当前保留上一次可用结果或显示未知。'
    });
  });

  test('keeps only the newest metadata records', () => {
    const records = Array.from({ length: MAX_HISTORY + 5 }, (_, index) =>
      createInteraction({ id: `r${index}`, startedAt: index })
    );

    const trimmed = trimHistory(records);

    expect(trimmed).toHaveLength(MAX_HISTORY);
    expect(trimmed[0].id).toBe('r5');
    expect(trimmed.at(-1).id).toBe(`r${MAX_HISTORY + 4}`);
  });
});
