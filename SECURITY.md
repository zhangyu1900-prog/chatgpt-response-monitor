# Security Policy

## Supported Versions

The project is currently pre-1.0. Security fixes target the latest `main` branch.

## Reporting A Vulnerability

Please open a private security advisory if the project is hosted on GitHub. If private advisories are unavailable, open an issue with a minimal description and avoid posting sensitive exploit details.

## Privacy-Sensitive Areas

Changes touching these areas need careful review:

- page request instrumentation
- storage writes
- permissions in `manifest.json`
- public IP and Scamalytics lookup logic
- UI rendering of page-derived metadata
