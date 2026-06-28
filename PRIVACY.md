# Privacy Policy

`chatgpt-response-monitor` is built to avoid collecting chat content.

## Data Stored Locally

The extension stores only metadata in `chrome.storage.local`:

- interaction id
- start, first-byte, completion, and failure timestamps
- transport type (`fetch`, `xhr`, or `websocket`)
- status and error category
- current public IP lookup result
- Scamalytics score and public IP risk fields

## Data Not Stored

The extension does not store:

- prompts
- ChatGPT replies
- request bodies
- response bodies
- cookies
- account identifiers
- page text

## Network Requests

The extension makes these metadata-only network requests:

- `https://api.ipify.org?format=json`
- `https://api64.ipify.org?format=json`
- `https://scamalytics.com/ip/<IP>`

The Scamalytics request necessarily includes the public IP address being checked.

## Clearing Data

Use the extension popup's **Clear** button to remove stored timing history. Browser extension data can also be removed from Chrome extension settings.
