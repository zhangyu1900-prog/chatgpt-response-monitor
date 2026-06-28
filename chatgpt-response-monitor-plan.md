# chatgpt-response-monitor 开发计划

## Summary

项目文件夹命名为 `chatgpt-response-monitor`。目标是开发一个轻量 Chrome 扩展，只在 `chatgpt.com` 生效，实时显示网页版 ChatGPT 交互延迟，同时显示当前公网 IP，并用 `https://scamalytics.com/ip/<IP>` 查询并展示 Scamalytics 欺诈评分。

插件默认不读取聊天正文、不上传聊天数据、不主动测速。IP 风险查询只发送公网 IP 到公网 IP 服务和 Scamalytics。

## Key Changes

- 创建 Manifest V3 Chrome 扩展。
- 页面右上角显示轻量浮窗：首响、总耗时、当前 IP、欺诈评分、风险等级。
- popup 展示最近 20 次交互记录、平均值、中位数、最大值、当前 IP、欺诈评分、手动刷新和清空历史。
- 只保存元数据，不保存 prompt、回复正文、请求体、响应体。
- 公网 IP 默认通过 `https://api.ipify.org?format=json` 获取，失败时 fallback 到 `https://api64.ipify.org?format=json`。
- Scamalytics 默认查询 `https://scamalytics.com/ip/<IP>` 并解析 `Fraud Score`、风险等级、ISP、组织、代理/VPN/Tor 字段。

## Files

- `manifest.json`：声明扩展权限、content script、background service worker。
- `src/inpage-monitor.js`：注入页面主环境，监听 `fetch`、`XMLHttpRequest`、`WebSocket`。
- `src/content.js`：接收页面事件并渲染 Shadow DOM 浮窗。
- `src/background.js`：保存历史记录，负责 IP 和 Scamalytics 查询。
- `src/metrics.js`：计算首响、生成、总耗时、均值、中位数、最大值。
- `src/ip-service.js`：获取公网 IP。
- `src/scamalytics-client.js`：请求和解析 Scamalytics 页面。
- `src/popup.html`、`src/popup.js`：展示统计和设置。
- `README.md`：安装、隐私、使用说明。

## Metrics

- `首响 = firstByteAt - startedAt`
- `生成 = completedAt - firstByteAt`
- `总耗时 = completedAt - startedAt`
- `欺诈评分 = Scamalytics Fraud Score / 100`
- 超过 30 秒无首响显示 `等待中`
- 超过 180 秒未完成显示 `长响应`
- Scamalytics 查询失败显示 `评分暂不可用`

## Data Model

延迟记录：

```json
{
  "id": "string",
  "startedAt": 0,
  "firstByteAt": 0,
  "completedAt": 0,
  "failedAt": 0,
  "transport": "fetch|xhr|websocket",
  "endpointType": "chatgpt",
  "status": "pending|streaming|completed|failed",
  "errorKind": "string|null"
}
```

IP 记录：

```json
{
  "ip": "string",
  "checkedAt": 0,
  "source": "api.ipify.org|api64.ipify.org",
  "fraudScore": 0,
  "riskLabel": "string",
  "ispName": "string",
  "organizationName": "string",
  "proxyFlags": {
    "proxy": false,
    "vpn": false,
    "tor": false
  },
  "lookupUrl": "https://scamalytics.com/ip/<IP>",
  "errorKind": "string|null"
}
```

## Implementation Steps

1. 初始化 `chatgpt-response-monitor` 文件夹，建立 Chrome 扩展基础结构和 `README.md`。
2. 先写测试，再实现 `src/metrics.js`：首响、完成、失败、长响应、均值、中位数、最大值、最近 100 条裁剪。
3. 先写测试，再实现 `src/ip-service.js`：主 IP 服务成功、fallback 成功、全部失败。
4. 先写测试，再实现 `src/scamalytics-client.js`：正常 HTML、缺失分数字段、403/网络失败。
5. 实现页面注入监听：只匹配 ChatGPT 相关流式请求和 WebSocket/HTTP 响应，用 `window.postMessage` 发送元数据。
6. 实现浮窗：Shadow DOM、折叠/展开、手动刷新 IP 评分。
7. 实现 background 与 popup：保存最近 100 条历史，popup 展示统计和 IP 风险详情。
8. 完成隐私与性能收尾：确认没有保存聊天正文，没有额外测速请求。

## Test Plan

- 单元测试：延迟计算、历史统计、IP 获取、Scamalytics 解析。
- 浏览器手测：ChatGPT 普通回复、长回复、失败请求、刷新页面、关闭扩展。
- 性能检查：浮窗刷新约 1 秒一次，历史写入至少间隔 2 秒。
- 隐私检查：`chrome.storage.local` 中没有 prompt、回复内容、请求体、响应体。

## Assumptions

- 首版只支持 Chrome / Edge Chromium。
- 首版只监控 `chatgpt.com`，不监控 Codex 桌面版。
- UI 使用“交互延迟/响应耗时”，不称为纯 ping/RTT。
- IP 风险评分来源为 Scamalytics 页面查询；如果页面结构或访问限制变化，显示 `评分暂不可用`。
