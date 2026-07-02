# chatgpt-response-monitor

一个轻量级 Manifest V3 Chrome 扩展，用于在 `chatgpt.com` 页面内显示 ChatGPT 网页版交互首响、VPN 延迟质量、当前公网 IP 和 Scamalytics 公网 IP 风险信息。

> 本项目不隶属于 OpenAI、ChatGPT、Scamalytics 或 ipify。

## 功能

- 仅在 `https://chatgpt.com/*` 生效。
- 页面右上角显示轻量浮窗。
- 显示当前交互首响。
- 显示 `VPN 延迟`：最近 20 次已完成交互的首响 P95。
- 使用圆形小灯标记 VPN 延迟质量。
- 显示当前公网 IP。
- 在 Scamalytics 页面可解析时，在公网 IP 旁显示地理位置。
- 查询并展示 Scamalytics 欺诈评分。
- 使用对号、问号、叹号标记 IP 欺诈风险。
- popup 展示最近 20 条元数据记录和统计指标。
- 支持手动刷新 IP 风险和清空本地历史。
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
- Scamalytics 页面可解析到的地理位置字段
- Scamalytics 返回的公网 IP 风险字段

公网 IP 查询会访问：

- `https://api.ipify.org?format=json`
- `https://api64.ipify.org?format=json`
- `https://scamalytics.com/ip/<IP>`

## VPN 延迟与风险图标

本扩展不主动测速。`VPN 延迟` 复用你正常使用 ChatGPT 时已经观测到的元数据，计算最近 20 次已完成交互的首响 P95。

VPN 延迟小灯：

- 绿色：最近 20 次首响 P95 小于 2 秒。
- 黄色：最近 20 次首响 P95 为 2 到 5 秒。
- 红色：最近 20 次首响 P95 大于 5 秒。

Scamalytics 欺诈风险图标：

- 绿色对号：欺诈分 0 到 30。
- 黄色问号：欺诈分 31 到 70。
- 红色叹号：欺诈分 71 到 100。

鼠标悬停在图标上可以看到简短说明。

## 地理位置显示

公网 IP 右侧的位置来自已有的 Scamalytics IP 查询结果，不会新增地理位置 API 请求。

如果 Scamalytics 页面能解析到 `Country Name` 和 `City`，浮窗会显示类似：

```text
1.2.3.4 · Japan Tokyo
```

如果 Scamalytics 查询失败、返回 403，或页面没有地理字段，扩展会保持原来的 IP 显示，不影响首响、VPN 延迟或历史记录。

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
- `src/background.js`：本地存储、历史记录、公网 IP 查询和 Scamalytics 查询。
- `src/metrics.js`：首响、VPN 延迟 P95、统计和风险分级。
- `src/ip-service.js`：公网 IP 查询和 fallback。
- `src/scamalytics-client.js`：Scamalytics 查询和 HTML 解析。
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
- 如果 Scamalytics 返回地理字段，确认 IP 旁或 popup 中出现位置；否则确认显示为 `--` 或仅显示 IP。
- 点击“刷新 IP”，确认 IP 风险信息刷新或显示不可用状态。
- 点击“清空”，确认历史记录被清空。
- 鼠标悬停在 VPN 延迟小灯和欺诈风险图标上，确认说明出现。
- 检查 `chrome.storage.local`，确认没有 prompt、回复正文、请求体或响应体。

## Gemini 支持计划

Gemini 支持已经保存为后续计划，当前版本尚未实现。计划见：

- `docs/superpowers/specs/2026-07-02-gemini-support-design.md`
- `docs/superpowers/plans/2026-07-02-gemini-support.md`

## 已知限制

- 当前版本只支持 Chrome 和 Edge Chromium。
- 当前版本只监控 `chatgpt.com`。
- `VPN 延迟` 是浏览器侧观测到的 ChatGPT 首响 P95，不是纯网络 ping。
- Scamalytics 页面结构或访问限制可能变化；解析失败时会显示评分暂不可用。

## 贡献

欢迎提交 issue 或 pull request。请先阅读 `CONTRIBUTING.md`。

## 许可证

本项目使用 MIT License。标准许可证正文见 `LICENSE`。
