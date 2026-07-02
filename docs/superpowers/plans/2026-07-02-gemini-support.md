# Gemini 支持实施计划

> **状态：** 已保存计划，暂不执行。后续开发时再按本计划实施。

**目标：** 在不增加主动测速、不保存聊天内容的前提下，让扩展支持 `gemini.google.com`。

**架构：** 抽出站点适配层，由 `inpage-monitor.js` 根据当前 hostname 选择 ChatGPT 或 Gemini 适配器；其余指标、IP 风险、popup 和浮窗逻辑继续复用现有模块。

**技术栈：** Manifest V3、原生 JavaScript ES modules、Shadow DOM、Chrome storage/runtime APIs、Vitest。

## 全局约束

- 只新增 Gemini，不新增其他 AI 站点。
- 不新增主动测速请求。
- 不读取、不保存、不上传 prompt、回复正文、请求体或响应体。
- Gemini 权限只覆盖 `https://gemini.google.com/*`。
- 保持现有 ChatGPT 功能不回退。
- 后续实现前必须先写失败测试，再写实现。

---

### 任务 1：站点适配器

**文件：**

- 新建：`src/site-adapters.js`
- 新建：`tests/site-adapters.test.js`

**接口：**

- `getSiteAdapterForUrl(url: string): SiteAdapter | null`
- `isMonitoredEndpoint(target: string, adapter: SiteAdapter): boolean`
- `isMonitoredSocket(target: string, adapter: SiteAdapter): boolean`

**步骤：**

- [ ] 为 ChatGPT、Gemini、非目标站点写失败测试。
- [ ] 实现 ChatGPT 与 Gemini 适配器。
- [ ] 验证 `npm test -- tests/site-adapters.test.js` 通过。

### 任务 2：注入监听改造

**文件：**

- 修改：`src/inpage-monitor.js`
- 修改：`tests/background-state.test.js`

**接口：**

- 页面事件新增 `siteId` 和 `siteName`。
- 旧字段 `endpointType` 保留为兼容字段。

**步骤：**

- [ ] 让 `inpage-monitor.js` 使用站点适配器，而不是写死 ChatGPT。
- [ ] Gemini 命中时发送 `siteId: "gemini"`。
- [ ] 非目标站点不发送事件。
- [ ] 确认事件不包含正文类字段。

### 任务 3：Manifest 权限

**文件：**

- 修改：`manifest.json`
- 修改：`README.md`

**步骤：**

- [ ] 在 `host_permissions` 增加 `https://gemini.google.com/*`。
- [ ] 在 `content_scripts.matches` 增加 `https://gemini.google.com/*`。
- [ ] 在 `web_accessible_resources.matches` 增加 `https://gemini.google.com/*`。
- [ ] README 增加 Gemini 支持说明。

### 任务 4：UI 与手测

**文件：**

- 修改：`src/content.js`
- 修改：`src/popup.js`
- 修改：`README.md`

**步骤：**

- [ ] 浮窗显示当前站点名：ChatGPT 或 Gemini。
- [ ] popup 最近记录显示站点名。
- [ ] 使用真实 Gemini 账号手测普通回复。
- [ ] 检查 `chrome.storage.local` 不含聊天正文。
- [ ] 运行 `npm run check`。
