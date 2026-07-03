import { describe, expect, test } from 'vitest';
import { createPublicSettings, sanitizeSettings } from '../src/settings.js';

describe('settings helpers', () => {
  test('sanitizes proxycheck API key and ignores unrelated fields', () => {
    expect(
      sanitizeSettings({
        proxycheckApiKey: '  abc-123_456  ',
        secret: 'do not keep'
      })
    ).toEqual({ proxycheckApiKey: 'abc-123_456' });
  });

  test('does not expose the stored key in public settings', () => {
    expect(createPublicSettings({ proxycheckApiKey: 'abc-123' })).toEqual({
      hasProxycheckApiKey: true
    });
    expect(createPublicSettings({ proxycheckApiKey: '' })).toEqual({
      hasProxycheckApiKey: false
    });
  });
});
