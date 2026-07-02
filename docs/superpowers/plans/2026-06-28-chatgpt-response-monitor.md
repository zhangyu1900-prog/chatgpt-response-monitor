# ChatGPT 响应监控扩展实施计划

> **状态：** 已完成。此文件保留为项目开发记录。

**目标：** 构建一个 Manifest V3 Chrome 扩展，用于监控 ChatGPT 网页版响应首响、展示公网 IP 风险元数据，并满足开源发布要求。

**架构：** 使用原生 JavaScript 实现轻量扩展。纯函数模块负责指标计算、公网 IP 查询和 Scamalytics 解析；content script 负责页面桥接和浮窗；background service worker 负责本地存储和网络查询。

**技术栈：** Manifest V3、原生 JavaScript ES modules、Shadow DOM、Chrome storage/runtime APIs、Vitest。

## 全局约束

- 扩展仅在 `https://chatgpt.com/*` 生效。
- 不保存 prompt、回复正文、请求体或响应体。
- 公网 IP 优先使用 `https://api.ipify.org?format=json`，失败后 fallback 到 `https://api64.ipify.org?format=json`。
- Scamalytics 查询使用 `https://scamalytics.com/ip/<IP>`。
- 历史记录只保留最近 100 条元数据记录。
- popup 展示最近 20 条记录和聚合指标。
- 开源准备包含 README、MIT License、隐私说明、贡献指南、安全政策和可复现测试。

---

### 任务 1：项目基础和测试

**文件：**

- 新建：`package.json`
- 新建：`.gitignore`
- 新建：`tests/metrics.test.js`
- 新建：`tests/ip-service.test.js`
- 新建：`tests/scamalytics-client.test.js`
- 新建：`README.md`
- 新建：`LICENSE`
- 新建：`PRIVACY.md`
- 新建：`CONTRIBUTING.md`
- 新建：`SECURITY.md`

**接口：**

- 产出 Vitest 测试，约束 `src/metrics.js`、`src/ip-service.js` 和 `src/scamalytics-client.js` 的公开 API。

**步骤：**

- [x] 使用 `npm install` 安装依赖。
- [x] 运行 `npm test` 并确认测试因源码模块尚不存在而失败。

### 任务 2：核心指标模块

**文件：**

- 新建：`src/metrics.js`
- 测试：`tests/metrics.test.js`

**接口：**

- `createInteraction`
- `markFirstByte`
- `completeInteraction`
- `failInteraction`
- `getLatency`
- `summarizeHistory`
- `trimHistory`
- `MAX_HISTORY`
- `FIRST_BYTE_WAIT_MS`
- `LONG_RESPONSE_MS`

**步骤：**

- [x] 实现测试要求的最小指标函数。
- [x] 运行 `npm test -- tests/metrics.test.js` 并确认通过。

### 任务 3：公网 IP 和 Scamalytics 模块

**文件：**

- 新建：`src/ip-service.js`
- 新建：`src/scamalytics-client.js`
- 测试：`tests/ip-service.test.js`
- 测试：`tests/scamalytics-client.test.js`

**接口：**

- `fetchPublicIp`
- `IP_SERVICES`
- `lookupScamalytics`
- `parseScamalyticsHtml`
- `buildLookupUrl`

**步骤：**

- [x] 实现公网 IP 查询和 fallback。
- [x] 实现 Scamalytics HTML 解析和失败处理。
- [x] 运行 `npm test -- tests/ip-service.test.js tests/scamalytics-client.test.js` 并确认通过。

### 任务 4：扩展运行时

**文件：**

- 新建：`manifest.json`
- 新建：`src/inpage-monitor.js`
- 新建：`src/content.js`
- 新建：`src/background.js`

**接口：**

- 消费任务 2 和任务 3 的核心模块。
- 产出 Manifest V3 扩展、页面请求监听、Shadow DOM 浮窗、background 存储和 IP 风险刷新能力。

**步骤：**

- [x] 添加 Manifest V3 权限、content script、background service worker、popup 和 web-accessible 注入脚本。
- [x] patch 页面 `fetch`、`XMLHttpRequest` 和 `WebSocket`，只观察时序，不保存正文。
- [x] 从页面向 background 转发元数据事件。
- [x] 在 `chrome.storage.local` 保存最近 100 条历史和当前 IP 风险。

### 任务 5：popup 和开源收尾

**文件：**

- 新建：`src/popup.html`
- 新建：`src/popup.js`
- 修改：`README.md`
- 修改：`PRIVACY.md`

**接口：**

- 消费 background 消息 `CRM_GET_STATE`、`CRM_REFRESH_IP` 和 `CRM_CLEAR_HISTORY`。
- 产出 popup UI，用于展示最近记录、统计指标、IP 风险详情、刷新和清空历史。

**步骤：**

- [x] 实现 popup 渲染和按钮动作。
- [x] 运行 `npm run check`。
- [x] 审查 storage 和源码，确认没有保存聊天正文。
- [x] 完成安装、隐私、权限、开发、测试、限制和非隶属说明。
