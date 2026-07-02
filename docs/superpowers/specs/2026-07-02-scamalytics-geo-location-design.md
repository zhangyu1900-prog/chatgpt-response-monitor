# Scamalytics 地理位置复用设计说明

## 目标

在不新增第三方请求的前提下，从现有 Scamalytics IP 查询页面中解析地理位置，并在公网 IP 旁显示。

示例显示：

```text
公网 IP  1.2.3.4 · 日本 东京
```

或在 popup 中显示：

```text
位置  日本 东京
```

## 非目标

- 不新增 `ip-api`、`ipinfo`、`ipdata` 等第三方地理位置 API。
- 不让地理位置查询阻塞浮窗、popup 或 IP 显示。
- 不要求 Scamalytics 页面抓取一定成功。
- 不保存 prompt、回复正文、请求体或响应体。

## 数据来源

复用已有请求：

```text
https://scamalytics.com/ip/<IP>
```

Scamalytics 页面中可能出现以下字段：

- `Country Name`
- `Country Code`
- `State / Province`
- `District / County`
- `City`
- `Postal Code`
- `Latitude`
- `Longitude`

由于 Scamalytics 对程序化请求可能返回 403，地理位置必须是机会型增强：解析到则显示，解析不到则保持原有 IP 展示。

## 数据模型

在 IP 风险记录中新增：

```json
{
  "geoLocation": {
    "countryName": "Japan",
    "countryCode": "JP",
    "stateProvince": "Tokyo",
    "districtCounty": null,
    "city": "Tokyo",
    "postalCode": null,
    "latitude": 35.6895,
    "longitude": 139.6917,
    "display": "Japan Tokyo"
  }
}
```

所有字段都允许为 `null`。如果没有任何可用地理字段，`geoLocation` 为 `null`。

## UI 规则

浮窗：

- 如果有地理位置，将公网 IP 显示为 `IP · 位置`。
- 如果没有地理位置，保持只显示 IP。
- 位置文本使用 `countryName + city`，如果没有城市则使用 `countryName + stateProvince`。

Popup：

- 在 IP 风险区增加 `位置` 字段。
- 无地理位置时显示 `--`。

## 隐私和性能

- 不新增网络请求。
- 不新增 host permissions。
- 不新增主动测速。
- 地理位置来自已有 Scamalytics 查询结果。
- Scamalytics 查询失败时不影响首响、VPN 延迟、IP 和历史记录显示。

## 测试

新增单元测试覆盖：

- 从常规 label/value HTML 中解析地理字段。
- 从表格式 HTML 中解析地理字段。
- 无地理字段时返回 `geoLocation: null`。
- background 组合 IP 风险记录时保留 `geoLocation`。
