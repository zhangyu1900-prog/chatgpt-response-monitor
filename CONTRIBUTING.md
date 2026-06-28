# Contributing

Thanks for helping improve `chatgpt-response-monitor`.

## Development Setup

```bash
npm install
npm test
npm run check
```

## Guidelines

- Keep the extension metadata-only. Do not store prompt text, reply text, request bodies, or response bodies.
- Keep the extension limited to `chatgpt.com` unless a change explicitly updates the privacy model.
- Add or update tests for metrics, IP lookup, and Scamalytics parsing changes.
- Prefer small, reviewable pull requests.

## Manual QA

Before opening a release pull request, load the extension unpacked and check:

- normal ChatGPT response
- long response
- failed or interrupted request
- page refresh
- popup refresh IP action
- popup clear history action
