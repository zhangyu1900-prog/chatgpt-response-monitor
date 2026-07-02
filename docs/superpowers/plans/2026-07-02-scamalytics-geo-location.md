# Scamalytics 地理位置复用实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**目标：** 复用现有 Scamalytics IP 查询页面解析地理位置，并在公网 IP 旁显示，且不新增网络请求。

**架构：** 扩展 `src/scamalytics-client.js` 的 HTML 解析结果，`src/background-state.js` 保留 `geoLocation` 字段，`src/content.js` 和 `src/popup.js` 只做显示层更新。

**技术栈：** Manifest V3、原生 JavaScript ES modules、Shadow DOM、Chrome storage/runtime APIs、Vitest。

## 全局约束

- 不新增第三方地理位置 API。
- 不新增主动测速请求。
- 不新增 host permissions。
- 地理位置解析失败时保持原有 IP 展示。
- 不保存 prompt、回复正文、请求体或响应体。
- 实现前先写失败测试。
- 提交前运行 `npm run check`。

---

### 任务 1：Scamalytics 地理字段解析

**文件：**

- 修改：`tests/scamalytics-client.test.js`
- 修改：`src/scamalytics-client.js`

**接口：**

- `parseScamalyticsHtml(...)` 结果新增 `geoLocation`。
- `geoLocation` 包含 `countryName`、`countryCode`、`stateProvince`、`districtCounty`、`city`、`postalCode`、`latitude`、`longitude`、`display`。

**步骤：**

- [ ] 添加失败测试：常规 HTML 能解析 `Country Name`、`City`、`Latitude`、`Longitude`。
- [ ] 添加失败测试：表格式 HTML 能解析地理字段。
- [ ] 添加失败测试：缺少地理字段时 `geoLocation` 为 `null`。
- [ ] 实现地理字段解析。
- [ ] 运行 `npm test -- tests/scamalytics-client.test.js`。

### 任务 2：状态模型和 UI

**文件：**

- 修改：`tests/background-state.test.js`
- 修改：`src/background-state.js`
- 修改：`src/content.js`
- 修改：`src/popup.html`
- 修改：`src/popup.js`

**接口：**

- `buildIpRiskRecord(...)` 保留 `scamalyticsRecord.geoLocation`。
- 浮窗 IP 字段支持显示 `IP · 位置`。
- popup IP 风险区新增 `位置` 字段。

**步骤：**

- [ ] 添加 background 状态测试，确认 `geoLocation` 被保留。
- [ ] 实现状态模型字段。
- [ ] 更新浮窗 IP 显示。
- [ ] 更新 popup 位置字段。
- [ ] 运行相关测试。

### 任务 3：中文文档和验证

**文件：**

- 修改：`README.md`
- 修改：`PRIVACY.md`

**步骤：**

- [ ] README 增加地理位置显示说明。
- [ ] PRIVACY 说明地理位置来自已有 Scamalytics 查询，不新增第三方服务。
- [ ] 运行 `npm run check`。
- [ ] 审查 `git diff --check` 和 `git diff --stat`。
- [ ] 提交 `feat: show scamalytics geo location`。
