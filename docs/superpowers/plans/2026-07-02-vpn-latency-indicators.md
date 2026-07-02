# VPN Latency Indicators Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace total-duration UI with observed VPN latency quality and add VPN/fraud visual indicators.

**Architecture:** Keep the current vanilla Manifest V3 architecture. Extend `src/metrics.js` with first-response percentiles and classification helpers, then consume those helpers from the background summary, overlay, and popup without adding network requests.

**Tech Stack:** Manifest V3, vanilla JavaScript ES modules, Shadow DOM, Chrome storage/runtime APIs, Vitest.

## Global Constraints

- Do not add active speed-test requests.
- Preserve metadata-only storage behavior.
- Keep the extension limited to `https://chatgpt.com/*`.
- Use latest 20 completed first-response samples for the displayed VPN latency P95.
- VPN latency thresholds are green `< 2000 ms`, yellow `2000-5000 ms`, red `> 5000 ms`.
- Fraud thresholds are green `0-30`, yellow `31-70`, red `71-100`.
- Add hover explanations for both visual indicators.
- Run `npm run check` before the implementation commit.

---

### Task 1: Metrics Summary And Classifiers

**Files:**
- Modify: `tests/metrics.test.js`
- Modify: `src/metrics.js`

**Interfaces:**
- Produces: `classifyVpnLatency(firstByteP95Ms)` returning `{ level, color, label, tooltip }`.
- Produces: `classifyFraudScore(fraudScore)` returning `{ level, symbol, label, tooltip }`.
- Produces: `summarizeHistory(records)` fields `p50FirstByteMs`, `p95FirstByteMs`, `maxFirstByteMs`, `vpnLatencyMs`, and `vpnLatencyQuality`.

- [ ] Add failing tests for first-response P50/P95/max summary and classifier thresholds.
- [ ] Run `npm test -- tests/metrics.test.js` and confirm the new tests fail because the new API is missing.
- [ ] Implement percentile summary and classifiers.
- [ ] Run `npm test -- tests/metrics.test.js` and confirm metrics tests pass.

### Task 2: Overlay And Popup Rendering

**Files:**
- Modify: `src/content.js`
- Modify: `src/popup.html`
- Modify: `src/popup.js`

**Interfaces:**
- Consumes: `state.summary.vpnLatencyMs`, `state.summary.vpnLatencyQuality`, and `ipRisk.fraudScore`.
- Produces: overlay and popup labels/icons replacing user-facing total duration displays.

- [ ] Replace overlay "总耗时" with "VPN 延迟".
- [ ] Add circular VPN status light and hover explanation.
- [ ] Add fraud score risk icon and hover explanation.
- [ ] Replace popup total-duration cards with P50/P95/max first-response cards.
- [ ] Replace recent-history total-duration column with first-response/VPN latency.

### Task 3: Documentation And Verification

**Files:**
- Modify: `README.md`

**Interfaces:**
- Produces: updated explanation and manual QA checklist for VPN latency and fraud icons.

- [ ] Update README to explain VPN latency P95 and icon thresholds.
- [ ] Run `npm run check`.
- [ ] Review `git diff` for scoped changes.
- [ ] Commit with `feat: add vpn latency and risk indicators`.
