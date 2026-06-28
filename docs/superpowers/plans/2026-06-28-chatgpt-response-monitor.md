# ChatGPT Response Monitor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Manifest V3 Chrome extension that monitors ChatGPT web response timing, displays public IP risk metadata, and is ready for open-source publication.

**Architecture:** Use a small vanilla JavaScript extension. Pure modules handle metrics, public IP lookup, and Scamalytics parsing; content scripts handle page integration and UI; the background service worker owns storage and network lookups.

**Tech Stack:** Manifest V3, vanilla JavaScript ES modules, Shadow DOM, Chrome storage/runtime APIs, Vitest.

## Global Constraints

- The extension only runs on `https://chatgpt.com/*`.
- The extension must not store prompt text, reply text, request bodies, or response bodies.
- Public IP lookup uses `https://api.ipify.org?format=json`, with fallback to `https://api64.ipify.org?format=json`.
- Scamalytics lookup uses `https://scamalytics.com/ip/<IP>`.
- History keeps the latest 100 metadata-only interaction records.
- Popup displays the latest 20 records and aggregate timing statistics.
- Open-source readiness includes README, MIT license, privacy notes, contribution guide, security guide, and reproducible tests.

---

### Task 1: Project Foundation And Tests

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `tests/metrics.test.js`
- Create: `tests/ip-service.test.js`
- Create: `tests/scamalytics-client.test.js`
- Create: `README.md`
- Create: `LICENSE`
- Create: `PRIVACY.md`
- Create: `CONTRIBUTING.md`
- Create: `SECURITY.md`

**Interfaces:**
- Produces: Vitest test suite describing the public APIs for `src/metrics.js`, `src/ip-service.js`, and `src/scamalytics-client.js`.

- [ ] Install dependencies with `npm install`.
- [ ] Run `npm test` and verify it fails because the source modules do not exist yet.

### Task 2: Core Metrics Module

**Files:**
- Create: `src/metrics.js`
- Test: `tests/metrics.test.js`

**Interfaces:**
- Produces: `createInteraction`, `markFirstByte`, `completeInteraction`, `failInteraction`, `getLatency`, `summarizeHistory`, `trimHistory`, `MAX_HISTORY`, `FIRST_BYTE_WAIT_MS`, `LONG_RESPONSE_MS`.

- [ ] Implement the minimal metrics functions required by the tests.
- [ ] Run `npm test -- tests/metrics.test.js` and verify all metrics tests pass.

### Task 3: IP Lookup And Scamalytics Modules

**Files:**
- Create: `src/ip-service.js`
- Create: `src/scamalytics-client.js`
- Test: `tests/ip-service.test.js`
- Test: `tests/scamalytics-client.test.js`

**Interfaces:**
- Produces: `fetchPublicIp`, `IP_SERVICES`, `lookupScamalytics`, `parseScamalyticsHtml`, `buildLookupUrl`.

- [ ] Implement public IP lookup with fallback and metadata-only failure records.
- [ ] Implement Scamalytics HTML parsing and lookup failure handling.
- [ ] Run `npm test -- tests/ip-service.test.js tests/scamalytics-client.test.js` and verify all tests pass.

### Task 4: Extension Runtime

**Files:**
- Create: `manifest.json`
- Create: `src/inpage-monitor.js`
- Create: `src/content.js`
- Create: `src/background.js`

**Interfaces:**
- Consumes: core modules from Tasks 2 and 3.
- Produces: Manifest V3 extension with page instrumentation, floating Shadow DOM panel, background storage, and IP risk refresh.

- [ ] Add Manifest V3 permissions, content script, background service worker, popup, and web-accessible injected script.
- [ ] Patch page `fetch`, `XMLHttpRequest`, and `WebSocket` without storing body content.
- [ ] Forward metadata-only events from the page to the background service worker.
- [ ] Store latest 100 history records and current IP risk in `chrome.storage.local`.

### Task 5: Popup And Open-Source Finish

**Files:**
- Create: `src/popup.html`
- Create: `src/popup.js`
- Modify: `README.md`
- Modify: `PRIVACY.md`

**Interfaces:**
- Consumes: background messages `CRM_GET_STATE`, `CRM_REFRESH_IP`, and `CRM_CLEAR_HISTORY`.
- Produces: popup UI with latest 20 records, aggregate stats, IP risk details, refresh, and clear history controls.

- [ ] Implement popup rendering and actions.
- [ ] Run `npm run check`.
- [ ] Review storage and source code for prompt/reply/body persistence.
- [ ] Ensure documentation explains installation, privacy, permissions, development, tests, limitations, and non-affiliation.
