# Draggable Overlay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the in-page monitor overlay draggable for the current page session so rare content overlap can be cleared without adding persistent state.

**Architecture:** Add a tiny global helper script for testable overlay position math, load it before `src/content.js`, and bind pointer drag handlers to the overlay topbar. Dragging clamps the panel inside the viewport and refresh/toggle buttons keep their existing behavior.

**Tech Stack:** Chrome MV3 content scripts, plain JavaScript, Vitest.

## Global Constraints

- Do not persist the dragged position to `chrome.storage.local`.
- Do not change timing, IP lookup, Scamalytics, popup, or history behavior.
- Keep the default overlay position at top-right after page reload.
- Keep refresh and collapse buttons clickable and non-dragging.
- Limit drag movement to the browser viewport so the overlay cannot be lost off-screen.

---

### Task 1: Testable Overlay Position Math

**Files:**
- Create: `src/overlay-position.js`
- Create: `tests/overlay-position.test.js`
- Modify: `manifest.json`

**Interfaces:**
- Produces: `globalThis.CRMOverlayPosition.clampPanelPosition(position, panelSize, viewportSize, margin)`
- Produces: `globalThis.CRMOverlayPosition.getDraggedPanelPosition(startPosition, startPointer, currentPointer, panelSize, viewportSize, margin)`

- [ ] **Step 1: Write the failing test**

Create `tests/overlay-position.test.js` with tests for clamping and pointer delta movement:

```js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/overlay-position.test.js`

Expected: FAIL because `src/overlay-position.js` does not exist yet.

- [ ] **Step 3: Write minimal implementation**

Create `src/overlay-position.js` as a classic content script that attaches the helper API to `globalThis.CRMOverlayPosition`.

- [ ] **Step 4: Load helper before content script**

Modify `manifest.json` so `src/overlay-position.js` is listed before `src/content.js` in `content_scripts[0].js`.

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- tests/overlay-position.test.js`

Expected: PASS.

### Task 2: Bind Current-Session Dragging

**Files:**
- Modify: `src/content.js`
- Modify: `README.md`

**Interfaces:**
- Consumes: `globalThis.CRMOverlayPosition.getDraggedPanelPosition(...)`

- [ ] **Step 1: Implement drag binding**

In `src/content.js`, add `enablePanelDrag(panel, topbar)` after the shadow DOM is created. Use pointer events on `.topbar`, ignore events from `button`, compute `left/top`, switch from `right` to `left` after drag starts, and call `setPointerCapture`/`releasePointerCapture` when available.

- [ ] **Step 2: Update README**

Mention that the in-page overlay can be dragged by its topbar for the current page session and resets to the default top-right position after reload.

- [ ] **Step 3: Run full verification**

Run: `npm run check`

Expected: all tests pass and all content/background/popup scripts pass `node --check`.

### Task 3: Commit and Push

**Files:**
- All files from Tasks 1 and 2.

- [ ] **Step 1: Review diff**

Run: `git diff --check`, `git diff --stat`, and `git status --short --branch`.

- [ ] **Step 2: Commit**

Run:

```bash
git add manifest.json README.md src/content.js src/overlay-position.js tests/overlay-position.test.js docs/superpowers/plans/2026-07-02-draggable-overlay.md
git commit -m "fix: make overlay draggable"
```

- [ ] **Step 3: Push**

Run:

```bash
git -c http.proxy=http://127.0.0.1:49193 push
```

If the VPN proxy port changes, read the Windows user proxy and retry with the current port.
