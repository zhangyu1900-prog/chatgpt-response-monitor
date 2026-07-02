# VPN 延迟与风险图标实施计划

> **状态：** 已完成。此文件保留为项目开发记录。

**目标：** 将用户界面中的总耗时替换为观测到的 VPN 延迟质量指标，并增加 VPN 和欺诈风险可视化图标。

**架构：** 保持当前原生 Manifest V3 架构。在 `src/metrics.js` 中增加首响百分位和分级函数，再由 background summary、浮窗和 popup 复用，不新增网络请求。

**技术栈：** Manifest V3、原生 JavaScript ES modules、Shadow DOM、Chrome storage/runtime APIs、Vitest。

## 全局约束

- 不新增主动测速请求。
- 保持元数据-only 存储行为。
- 扩展仍只在 `https://chatgpt.com/*` 生效。
- 使用最近 20 条已完成首响样本计算 VPN 延迟 P95。
- VPN 延迟阈值：绿色 `< 2000 ms`，黄色 `2000-5000 ms`，红色 `> 5000 ms`。
- 欺诈评分阈值：绿色 `0-30`，黄色 `31-70`，红色 `71-100`。
- 两个图标都需要悬停说明。
- 实现提交前运行 `npm run check`。

---

### 任务 1：指标统计和分级函数

**文件：**

- 修改：`tests/metrics.test.js`
- 修改：`src/metrics.js`

**接口：**

- `classifyVpnLatency(firstByteP95Ms)` 返回 `{ level, color, label, tooltip }`。
- `classifyFraudScore(fraudScore)` 返回 `{ level, symbol, label, tooltip }`。
- `summarizeHistory(records)` 新增 `p50FirstByteMs`、`p95FirstByteMs`、`maxFirstByteMs`、`vpnLatencyMs` 和 `vpnLatencyQuality`。

**步骤：**

- [x] 为首响 P50/P95/最大值和分级阈值添加失败测试。
- [x] 运行 `npm test -- tests/metrics.test.js`，确认新测试因 API 缺失而失败。
- [x] 实现百分位统计和分级函数。
- [x] 运行 `npm test -- tests/metrics.test.js`，确认通过。

### 任务 2：浮窗和 popup 渲染

**文件：**

- 修改：`src/content.js`
- 修改：`src/popup.html`
- 修改：`src/popup.js`

**接口：**

- 消费 `state.summary.vpnLatencyMs`、`state.summary.vpnLatencyQuality` 和 `ipRisk.fraudScore`。
- 产出替代总耗时显示的 VPN 延迟标签和图标。

**步骤：**

- [x] 将浮窗“总耗时”改为“VPN 延迟”。
- [x] 增加 VPN 圆形状态灯和悬停说明。
- [x] 增加欺诈评分风险图标和悬停说明。
- [x] 将 popup 总耗时指标卡替换为 P50/P95/最大首响。
- [x] 将最近历史中的总耗时列替换为首响/VPN 延迟。

### 任务 3：文档和验证

**文件：**

- 修改：`README.md`

**接口：**

- 产出 VPN 延迟和欺诈风险图标的说明及手动验收清单。

**步骤：**

- [x] 更新 README，说明 VPN 延迟 P95 和图标阈值。
- [x] 运行 `npm run check`。
- [x] 审查 `git diff`，确认改动范围合理。
- [x] 使用提交信息 `feat: add vpn latency and risk indicators` 提交。
