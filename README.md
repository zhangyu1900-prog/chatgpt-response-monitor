# chatgpt-response-monitor

A lightweight Manifest V3 Chrome extension for `chatgpt.com`.

It shows ChatGPT web first-response timing and observed VPN latency quality in a small page overlay, displays the current public IP address, and looks up public IP risk metadata from Scamalytics.

## Privacy First

This extension is designed to store metadata only.

- It does not store prompts.
- It does not store ChatGPT replies.
- It does not store request bodies or response bodies.
- It does not upload chat content.
- It does not run active speed tests.

Public IP lookup sends your public IP request to ipify. IP risk lookup sends only that public IP address to Scamalytics.

## Install Locally

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked**.
4. Select this project folder.
5. Open `https://chatgpt.com`.

## Development

```bash
npm install
npm test
npm run check
```

The extension uses plain JavaScript and does not require a build step.

## Project Structure

- `manifest.json`: Manifest V3 permissions and extension entry points.
- `src/inpage-monitor.js`: page-world request timing observer.
- `src/content.js`: Shadow DOM overlay and page-to-extension bridge.
- `src/background.js`: storage, history, public IP lookup, and Scamalytics lookup.
- `src/metrics.js`: timing and aggregate calculations.
- `src/ip-service.js`: public IP lookup with fallback.
- `src/scamalytics-client.js`: Scamalytics lookup and HTML parsing.
- `src/popup.html` and `src/popup.js`: extension popup.
- `tests/`: unit tests for metadata, timing, lookup, and parsing behavior.

## How It Works

The content script injects a small page-world observer on `chatgpt.com`. The observer watches ChatGPT-related `fetch`, `XMLHttpRequest`, and `WebSocket` activity and posts timing events back to the content script.

For streamed `fetch` responses, the observer reads a cloned response stream only to detect chunk timing. It does not decode, store, upload, or render response content.

The background service worker stores the latest 100 metadata-only timing records in `chrome.storage.local`. The popup renders the latest 20 records and aggregate first-response timing statistics.

## VPN Latency And Risk Indicators

The extension does not run active speed tests. Its **VPN 延迟** value is the P95 first-response latency from the latest 20 completed ChatGPT interactions. This makes the metric low-impact because it reuses metadata already observed while you use ChatGPT.

VPN latency light:

- Green: latest-20 first-response P95 is less than 2 seconds.
- Yellow: latest-20 first-response P95 is 2 to 5 seconds.
- Red: latest-20 first-response P95 is greater than 5 seconds.

Fraud score icon:

- Green check: Scamalytics score 0 to 30.
- Yellow question mark: Scamalytics score 31 to 70.
- Red exclamation mark: Scamalytics score 71 to 100.

Hover over either icon in the overlay or popup to see the threshold explanation.

## Permissions

- `storage`: stores metadata-only timing history and the latest IP risk result.
- `https://chatgpt.com/*`: runs the content script only on ChatGPT web.
- `https://api.ipify.org/*` and `https://api64.ipify.org/*`: fetches public IP.
- `https://scamalytics.com/*`: fetches public IP risk metadata.

## Limitations

- First release supports Chrome and Edge Chromium.
- First release monitors `chatgpt.com` only.
- Timing reflects browser-observed interaction latency, not a raw network ping.
- Scamalytics page structure or access restrictions can change; when parsing fails, the UI shows the score as unavailable.

## Manual QA Checklist

- Load the extension unpacked in Chrome or Edge Chromium.
- Open `https://chatgpt.com`.
- Confirm the overlay appears in the upper-right corner.
- Send a normal prompt and confirm first response and VPN latency update.
- Try several prompts and confirm the VPN latency light changes according to the latest-20 first-response P95 threshold.
- Open the popup and confirm the latest 20 metadata records and aggregate first-response stats render.
- Hover over the VPN latency light and fraud score icon to confirm their explanations appear.
- Use **刷新 IP** to refresh IP risk metadata.
- Use **清空** to clear local timing history.
- Inspect `chrome.storage.local` and confirm no prompts, replies, request bodies, or response bodies are stored.

## Non-Affiliation

This project is not affiliated with, endorsed by, or sponsored by OpenAI, ChatGPT, Scamalytics, or ipify.

## License

MIT
