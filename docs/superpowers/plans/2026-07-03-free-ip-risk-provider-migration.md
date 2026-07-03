# 免费 IP 风险数据源迁移计划

## 背景

当前扩展通过解析 `https://scamalytics.com/ip/<IP>` 公开 HTML 页面获取欺诈评分。2026-07-03 实测结果显示：

- Scamalytics 网页在浏览器里仍能展示 `Fraud Score`。
- 扩展后台和 Node `fetch()` 请求同一页面时收到 Cloudflare `403 Forbidden`。
- 本地解析测试仍通过，问题不在 HTML 解析代码本身。

因此长期方案应从“解析公开网页”迁移到“使用明确允许程序化访问的免费 API”。

## 调研结论

### 推荐主数据源：proxycheck.io

理由：

- 免费计划存在，注册后提供 1,000 次/日查询额度。
- 免费计划与付费计划使用相同功能和准确性。
- API 更贴近当前 UI 语义，可提供代理/VPN 判断和 `risk` 风险分。
- 支持 CORS，未来如果需要客户端调用也更容易。

注意：

- 开源项目不能提交个人 API key。
- 应支持两种模式：
  - 无 key 模式：低频个人使用，依赖匿名/公共额度。
  - 用户自带 key 模式：在扩展本地设置中保存，不进入仓库。

### 推荐 fallback：ipapi.is

理由：

- 匿名免费额度为 1,000 次/日。
- HTTPS JSON API，可无 key 使用。
- 提供 `is_datacenter`、`is_tor`、`is_proxy`、`is_vpn`、`is_abuser` 等安全标记。
- 同时返回地理位置、ASN、公司/组织信息，可替代当前 Scamalytics 地理位置解析。

注意：

- 它没有直接等价于 Scamalytics 的“欺诈分”。
- 需要在本地用安全标记合成一个 `riskScore`，并在 UI 中标注“估算”或显示来源。

### 可选数据源：AbuseIPDB

理由：

- 免费个人计划提供 1,000 次/日 IP check/report。
- 返回 `abuseConfidenceScore`，是 0-100 的滥用置信分。

注意：

- 需要 API key。
- 更偏“被举报滥用记录”，不等价于 VPN/代理质量。
- 适合作为高级可选增强，不适合作为默认唯一数据源。

### 暂不推荐默认使用：IP-API、DB-IP、IPQualityScore、Scamalytics 官方 API

- IP-API 免费端点没有 HTTPS，不适合 Chrome 扩展默认请求。
- DB-IP 免费版更偏地理位置，免费额度为 500 次/日，风险字段覆盖不如主方案清晰。
- IPQualityScore 有免费查询/试用，但更偏商业试用和 API key 模式，开源默认集成成本较高。
- Scamalytics 官方 API 可以作为可选适配器，但必须先确认免费额度、注册流程和 key 使用条款；不应继续解析公开 HTML。

## 推荐架构

新增统一的 IP 风险 Provider 层，把“数据源返回格式”与“扩展内部状态/UI”隔离。

```text
background.js
  -> ip-risk-service.js
       -> providers/proxycheck-client.js
       -> providers/ipapi-client.js
       -> providers/scamalytics-api-client.js（可选，后续）
  -> background-state.js
  -> popup/content UI
```

统一内部数据结构：

```js
{
  ip: '1.2.3.4',
  checkedAt: 1780000000000,
  source: 'proxycheck.io',
  riskScore: 42,
  riskScoreKind: 'provider' | 'estimated',
  riskLabel: 'low' | 'medium' | 'high' | null,
  proxyFlags: {
    proxy: false,
    vpn: true,
    tor: false,
    datacenter: false,
    abuser: false
  },
  geoLocation: {
    countryName: 'Japan',
    countryCode: 'JP',
    stateProvince: 'Tokyo',
    city: 'Tokyo',
    latitude: 35.6895,
    longitude: 139.6917,
    display: 'Japan Tokyo'
  },
  providerError: null
}
```

兼容旧字段：

- 短期保留 `fraudScore`，由 `riskScore` 映射得到，避免一次性改动太大。
- UI 文案从“欺诈评分”逐步改成“IP 风险分”或“代理风险分”，降低不同数据源语义不一致的问题。

## 分阶段实施

### 阶段 1：Provider 抽象和 proxycheck.io 主路径

目标：

- 新增 `src/ip-risk-service.js`。
- 新增 `src/providers/proxycheck-client.js`。
- 将 `background.js` 从直接调用 `lookupScamalytics()` 改为调用 `lookupIpRisk()`。
- 默认优先使用 proxycheck.io。
- 添加 403/429/网络错误的明确错误类型。

测试：

- proxycheck 返回 `risk` 时能映射到 `riskScore/fraudScore`。
- proxycheck 返回 VPN/Proxy/Tor 时能映射到 `proxyFlags`。
- 429 时不覆盖上一条可用结果，UI 显示“额度受限”。
- 网络错误时保留降级行为。

### 阶段 2：ipapi.is fallback 和估算风险分

目标：

- 新增 `src/providers/ipapi-client.js`。
- 当 proxycheck 不可用、无 key 超额、或网络失败时，自动 fallback 到 ipapi.is。
- 根据安全标记合成估算分。

建议估算规则：

```text
is_tor: +90
is_proxy: +70
is_vpn: +45
is_datacenter: +25
is_abuser: +40
最高封顶 100
没有任何风险标记：0
```

UI：

- `provider` 分数显示为 `42/100`。
- `estimated` 分数显示为 `约 45/100`，tooltip 说明来自安全标记估算。

测试：

- 多个标记叠加时封顶 100。
- 无标记时风险分为 0。
- fallback 成功时 `source` 显示 `ipapi.is`。

### 阶段 3：用户自带 API key 设置

目标：

- popup 或 options 页面增加“IP 风险数据源设置”。
- 支持用户填入 proxycheck.io API key。
- key 只保存到 `chrome.storage.local`，不提交到仓库。
- README 和 PRIVACY 明确说明 key 的保存范围。

测试：

- 填 key 后请求带 key。
- 清除 key 后回到匿名模式。
- key 不出现在历史记录和导出文档里。

### 阶段 4：UI 文案与隐私文档整理

目标：

- 将“欺诈评分”改为更中性的“IP 风险分”。
- tooltip 显示数据源和刷新时间。
- popup 增加错误状态：
  - `额度受限`
  - `数据源拒绝请求`
  - `网络不可用`
  - `估算结果`
- README 增加免费额度说明和数据源列表。
- PRIVACY 增加 proxycheck.io/ipapi.is 的外部请求说明。

### 阶段 5：保留 Scamalytics 为手动/可选适配器

目标：

- 删除公开 HTML 解析作为默认路径。
- 如果用户未来注册 Scamalytics 官方 API，可通过 provider 适配器接入。
- 保留旧 `scamalytics-client` 测试作为迁移参考，后续确认无用后再移除。

## 验收标准

- 在没有任何 API key 的情况下，扩展仍能给出可用的 IP 风险/代理质量信息。
- 不再依赖 Scamalytics 公开 HTML 页面。
- 数据源被 403/429 拒绝时，UI 能说清楚原因。
- 免费额度消耗可控：只在安装/启动/手动刷新/公网 IP 变化时查询，不做高频轮询。
- 开源仓库不包含任何私钥、token 或个人 API key。
- `npm run check` 全部通过。

## 参考链接

- Scamalytics 页面仍展示 Fraud Score 和 API/free tier 入口：https://scamalytics.com/ip/8.8.8.8
- proxycheck.io 免费计划：https://proxycheck.io/pricing/
- proxycheck.io API 文档：https://proxycheck.io/api/
- ipapi.is 开发文档：https://ipapi.is/developers.html
- AbuseIPDB 定价：https://www.abuseipdb.com/pricing
- AbuseIPDB API 文档：https://docs.abuseipdb.com/
- IP-API 免费端点限制：https://ip-api.com/docs/api:json
- DB-IP 免费 API：https://db-ip.com/api/free
