import { describe, expect, test } from 'vitest';
import {
  FIRST_BYTE_WAIT_MS,
  LONG_RESPONSE_MS,
  MAX_HISTORY,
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
      averageFirstByteMs: 200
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
