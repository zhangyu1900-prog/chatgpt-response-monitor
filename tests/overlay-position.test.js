import { describe, expect, test } from 'vitest';
import '../src/overlay-position.js';

const { clampPanelPosition, getDraggedPanelPosition } = globalThis.CRMOverlayPosition;

describe('overlay position helpers', () => {
  test('clamps panel position inside the viewport', () => {
    expect(
      clampPanelPosition(
        { left: -20, top: 700 },
        { width: 268, height: 120 },
        { width: 800, height: 600 },
        8
      )
    ).toEqual({ left: 8, top: 472 });
  });

  test('calculates dragged position from the initial pointer delta', () => {
    expect(
      getDraggedPanelPosition(
        { left: 500, top: 14 },
        { x: 700, y: 30 },
        { x: 620, y: 90 },
        { width: 268, height: 120 },
        { width: 800, height: 600 },
        8
      )
    ).toEqual({ left: 420, top: 74 });
  });
});
