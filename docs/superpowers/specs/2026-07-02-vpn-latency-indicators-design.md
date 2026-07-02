# VPN Latency Indicators Design

## Goal

Replace the user-facing "total duration" metric with a lower-impact VPN latency quality signal, and add two compact visual indicators:

- VPN latency quality: circular green/yellow/red light.
- Scamalytics fraud risk: green check, yellow question mark, or red exclamation mark.

Existing extension behavior stays unchanged otherwise. The extension must not add active speed-test requests.

## Metric Choice

Use the latest 20 completed ChatGPT interactions' first-response latency P95 as the displayed VPN latency value.

Reasoning:

- It uses metadata the extension already observes, so it adds no network traffic.
- First-response latency is less affected by answer length than total duration.
- P95 captures tail latency and intermittent VPN stalls better than a single sample or average.

The metric is not a pure VPN benchmark because ChatGPT server queueing and first-token generation are still included. UI copy should describe it as a browser-observed ChatGPT access latency signal, not raw ping.

## Thresholds

VPN latency quality:

- Green: P95 first response latency is less than 2,000 ms.
- Yellow: P95 first response latency is 2,000 ms through 5,000 ms.
- Red: P95 first response latency is greater than 5,000 ms.
- Unknown: no completed first-response data.

Fraud score quality:

- Green check: score 0 through 30.
- Yellow question mark: score 31 through 70.
- Red exclamation mark: score 71 through 100.
- Unknown: score unavailable.

## Overlay Changes

The floating overlay keeps:

- first response latency
- current public IP
- fraud score
- risk label
- refresh IP and collapse buttons

The existing "total duration" field changes to "VPN 延迟" and shows the latest 20-response P95 first-response value. A circular status light appears next to the value. Hovering the light explains the threshold and reminds users it is based on observed ChatGPT first-response latency.

The fraud score field gains a compact risk icon. Hovering the icon explains the low/medium/high score bucket.

## Popup Changes

The popup metric cards change from total-duration statistics to first-response latency statistics:

- P50 首响
- P95 首响
- 最大首响

The recent-history table changes its last column from total duration to "VPN 延迟", using each record's first-response latency. The popup also shows the VPN status light and fraud risk icon with hover explanations.

## Testing

Add unit tests for:

- first-response P50/P95/max summary values
- VPN latency classification thresholds
- fraud score classification thresholds

Run `npm run check` before committing the implementation.
