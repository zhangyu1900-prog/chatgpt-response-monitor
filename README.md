# chatgpt-response-monitor

一个轻量级 Manifest V3 Chrome 扩展，用于在 `chatgpt.com` 页面内显示 ChatGPT 网页版交互首响、VPN 延迟质量、当前公网 IP 和免费 IP 风险数据源返回的代理/VPN 风险信息。

> 本项目不隶属于 OpenAI、ChatGPT、proxycheck.io、ipapi.is、Scamalytics 或 ipify。

## 功能

- 仅在 `https://chatgpt.com/*` 生效。
- 页面右上角显示轻量浮窗。
- 显示当前交互首响。
- 显示 `VPN 延迟`：最近 20 次已完成交互的首响 P95。
- 使用圆形小灯标记 VPN 延迟质量。
- 显示当前公网 IP。
- 使用 proxycheck.io 查询 IP 风险分、代理/VPN/Tor 标记和地理位置。
- proxycheck.io 不可用或额度受限时，fallback 到 ipapi.is 并基于安全标记估算 IP 风险分。
- 使用对号、问号、叹号标记 IP 风险高低。
- popup 展示最近 20 条元数据记录、统计指标和 IP 风险详情。
- 支持手动刷新 IP 风险、清空本地历史，以及可选保存 proxycheck.io API key。
- 浮窗顶部栏支持当前页面内拖动，刷新页面后恢复默认右上角位置。

## 隐私优先

本扩展只保存元数据。

不会保存：

- prompt
- ChatGPT 回复正文
- 请求体
- 响应体
- cookie
- 账号标识
- 页面文本

会保存：

- 请求开始、首响、完成、失败时间戳
- 请求通道类型，例如 `fetch`、`xhr`、`websocket`
- 请求状态和错误类型
- 当前公网 IP 查询结果
- IP 风险分、风险来源、代理/VPN/Tor/机房/滥用标记
- 数据源返回的公开地理位置字段
- 可选的 proxycheck.io API key，仅保存到 `chrome.storage.local`

公网 IP 和 IP 风险查询会访问：

- `https://api.ipify.org?format=json`
- `https://api64.ipify.org?format=json`
- `https://proxycheck.io/v3/<IP>?vpn=1&asn=1&risk=1`
- `https://api.ipapi.is/?q=<IP>`

## VPN 延迟与风险图标

本扩展不主动测速。`VPN 延迟` 复用你正常使用 ChatGPT 时已经观测到的元数据，计算最近 20 次已完成交互的首响 P95。

VPN 延迟小灯：

- 绿色：最近 20 次首响 P95 小于 2 秒。
- 黄色：最近 20 次首响 P95 为 2 到 5 秒。
- 红色：最近 20 次首响 P95 大于 5 秒。

IP 风险图标：

- 绿色对号：IP 风险分 0 到 30。
- 黄色问号：IP 风险分 31 到 70。
- 红色叹号：IP 风险分 71 到 100。
- 灰色问号：所有免费数据源均不可用，或当前免费额度受限。

鼠标悬停在图标上可以看到简短说明。如果分数来自 ipapi.is fallback，界面会显示为 `约 45/100`，表示它是根据安全标记估算出的风险分。

## 免费数据源

默认主数据源是 proxycheck.io。无 key 时会使用匿名免费额度；如果你注册了免费账号，可以在 popup 中填写自己的 proxycheck.io API key，以获得更稳定的免费额度。

fallback 数据源是 ipapi.is。它不需要 key，匿名免费额度可用于低频个人使用，并提供 `is_proxy`、`is_vpn`、`is_tor`、`is_datacenter`、`is_abuser` 等安全标记。

本扩展不再依赖 Scamalytics 公开 HTML 页面解析。Scamalytics 相关代码暂时保留为迁移参考，默认查询链路不会使用它。

## API key 是什么

API key 可以理解成某个网站发给你的“访问凭证”。proxycheck.io 用它识别是谁在使用免费额度。

- 不填 key：插件仍可尝试匿名免费查询，适合低频个人使用。
- 填 key：插件会在查询 proxycheck.io 时带上你的 key，额度更稳定。
- key 只保存在本机 Chrome 的 `chrome.storage.local` 中。
- 仓库不会包含任何 key，历史记录也不会保存 key。
- popup 只显示“已保存/未保存”，不会把已保存 key 明文回显出来。

## 浮窗拖动

如果浮窗遮挡网页内容，可以按住浮窗顶部栏拖动到当前可视区域内的其他位置。

拖动位置只在当前页面会话内生效，不会写入本地存储；刷新页面后会恢复默认右上角位置。

## 本地安装

1. 打开 Chrome 或 Edge Chromium。
2. 访问 `chrome://extensions`。
3. 打开右上角“开发者模式”。
4. 点击“加载已解压的扩展程序”。
5. 选择本项目根目录。
6. 打开 `https://chatgpt.com` 并刷新页面。

## 开发

```bash
npm install
npm test
npm run check
```

本项目使用原生 JavaScript，不需要构建步骤。

## 项目结构

- `manifest.json`：Manifest V3 配置、权限和扩展入口。
- `src/inpage-monitor.js`：页面主环境中的请求时序观察器。
- `src/content.js`：Shadow DOM 浮窗和页面到扩展的桥接层。
- `src/overlay-position.js`：浮窗拖动时的位置计算和边界限制。
- `src/background.js`：本地存储、历史记录、公网 IP 查询和 IP 风险查询。
- `src/metrics.js`：首响、VPN 延迟 P95、统计和风险分级。
- `src/ip-service.js`：公网 IP 查询和 fallback。
- `src/ip-risk-service.js`：IP 风险 provider 调度和 fallback。
- `src/ip-risk-record.js`：统一 IP 风险记录结构和通用映射 helper。
- `src/providers/proxycheck-client.js`：proxycheck.io API 客户端。
- `src/providers/ipapi-client.js`：ipapi.is API 客户端和估算风险分。
- `src/settings.js`：本地设置清洗和公开状态 helper。
- `src/scamalytics-client.js`：旧 Scamalytics HTML 解析，暂保留为迁移参考。
- `src/popup.html`、`src/popup.js`：扩展 popup。
- `tests/`：单元测试。
- `docs/superpowers/`：设计和实施计划记录。

## 手动验收清单

- 加载未打包扩展后，打开 `https://chatgpt.com`。
- 确认页面右上角出现浮窗。
- 按住浮窗顶部栏拖动，确认浮窗可移动且不会被拖出浏览器可视区域；刷新页面后确认浮窗回到右上角。
- 发送普通问题，确认首响更新。
- 多发送几次问题，确认 VPN 延迟和小灯状态更新。
- 打开 popup，确认最近记录、P50 首响、VPN 延迟、最大首响显示正常。
- 点击“刷新 IP”，确认 IP 风险分、位置、代理/VPN/Tor 标记刷新，或明确显示“额度受限/数据源拒绝/网络不可用”。
- 在 popup 中保存一个 proxycheck.io API key，确认状态变为“已保存”，刷新后不会明文回显 key。
- 点击“清除”删除 proxycheck.io API key，确认状态回到“未保存”。
- 点击“清空”，确认历史记录被清空。
- 鼠标悬停在 VPN 延迟小灯和 IP 风险图标上，确认说明出现。
- 检查 `chrome.storage.local`，确认没有 prompt、回复正文、请求体或响应体。

## Gemini 支持计划

Gemini 支持已经保存为后续计划，当前版本尚未实现。计划见：

- `docs/superpowers/specs/2026-07-02-gemini-support-design.md`
- `docs/superpowers/plans/2026-07-02-gemini-support.md`

## 已知限制

- 当前版本只支持 Chrome 和 Edge Chromium。
- 当前版本只监控 `chatgpt.com`。
- `VPN 延迟` 是浏览器侧观测到的 ChatGPT 首响 P95，不是纯网络 ping。
- 免费 IP 风险数据源可能有匿名额度限制；如果额度受限，可填写自己的 proxycheck.io 免费 API key。
- ipapi.is fallback 风险分是根据安全标记估算，不等价于 proxycheck.io 的 provider 分数。

## 贡献

欢迎提交 issue 或 pull request。请先阅读 `CONTRIBUTING.md`。

## 许可证

本项目使用 MIT License。标准许可证正文见 `LICENSE`。