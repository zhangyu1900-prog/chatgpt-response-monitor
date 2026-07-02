# Gemini 支持设计说明

## 状态

已保存计划，暂不开发。

## 目标

在后续版本中，让扩展除 `chatgpt.com` 外，也能在 `gemini.google.com` 上显示相同的观测指标：

- 首响
- VPN 延迟，即最近 20 次已完成交互的首响 P95
- 当前公网 IP
- Scamalytics 欺诈评分与风险图标

本设计只增加 Gemini，不扩展到 Claude、Perplexity、Poe 或其他站点。

## 非目标

- 不新增主动测速请求。
- 不读取或保存 Gemini 的 prompt、回复正文、请求体或响应体。
- 不把项目重命名为通用多站点扩展。
- 不在本阶段实现 Gemini 支持。

## 设计方向

新增一个轻量站点适配层，避免继续在 `src/inpage-monitor.js` 中写死 ChatGPT 判断。第一版只包含两个适配器：

- `chatgpt`：匹配 `chatgpt.com`
- `gemini`：匹配 `gemini.google.com`

每个适配器声明：

- `siteId`
- `displayName`
- `hostnames`
- `endpointKeywords`
- `socketKeywords`

`inpage-monitor.js` 根据当前 hostname 选择适配器。请求命中当前站点的 endpoint/socket 关键词后，只发送元数据事件。

## Gemini 初始匹配策略

Gemini 真实请求路径可能随 Google 前端实验变化。初始版本采用保守关键词匹配：

- `batchexecute`
- `generate`
- `stream`
- `conversation`
- `message`
- `assistant`

首版需要用真实账号手测。如果发现噪声请求过多，再根据 DevTools Network 面板收紧关键词。

## 数据模型

现有历史记录中继续保留 `endpointType` 以兼容旧数据，同时新增：

```json
{
  "siteId": "chatgpt|gemini",
  "siteName": "ChatGPT|Gemini"
}
```

`summarizeHistory` 第一版可以继续混合统计所有站点。后续如果 Gemini 与 ChatGPT 都长期使用，再考虑增加站点筛选。

## Manifest 权限

后续实现需要在 `manifest.json` 中增加：

```json
"https://gemini.google.com/*"
```

并同步扩展：

- `host_permissions`
- `content_scripts.matches`
- `web_accessible_resources.matches`

## 测试要求

需要新增单元测试覆盖：

- ChatGPT URL 命中 ChatGPT 适配器。
- Gemini URL 命中 Gemini 适配器。
- 非目标站点不命中。
- Gemini 事件进入 background 后只保存元数据。
- 旧历史记录缺少 `siteId` 时仍可正常统计。

## 手测要求

实现后需要用真实 Gemini 账号验证：

- `https://gemini.google.com` 页面能显示浮窗。
- 发送普通问题后首响更新。
- 多次交互后 VPN 延迟 P95 更新。
- popup 能显示 Gemini 产生的历史记录。
- `chrome.storage.local` 不含 prompt、回复正文、请求体或响应体。
