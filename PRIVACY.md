# 隐私说明

`chatgpt-response-monitor` 的设计目标是：只观测交互元数据，不收集聊天内容。

## 本地保存的数据

扩展会在 `chrome.storage.local` 中保存以下元数据：

- 交互 id
- 开始、首响、完成和失败时间戳
- 请求通道类型：`fetch`、`xhr` 或 `websocket`
- 状态和错误分类
- 当前公网 IP
- Scamalytics 欺诈评分和公开风险字段
- Scamalytics 页面中可解析到的公开地理位置字段

## 不保存的数据

扩展不会保存：

- prompt
- ChatGPT 回复正文
- 请求体
- 响应体
- cookie
- 账号标识
- 页面正文
- 聊天标题

## 网络请求

扩展会发起以下与元数据相关的网络请求：

- `https://api.ipify.org?format=json`
- `https://api64.ipify.org?format=json`
- `https://scamalytics.com/ip/<IP>`

Scamalytics 查询必然会把待查询的公网 IP 放在 URL 中。扩展不会向这些服务发送聊天内容。

如果 Scamalytics 页面返回国家、地区、城市、经纬度等公开 IP 地理字段，扩展会复用这些字段进行展示。扩展不会为地理位置显示新增第三方 API 请求。

## 数据清理

你可以在扩展 popup 中点击“清空”删除本地历史记录。也可以在浏览器扩展设置中移除扩展数据。

## 权限说明

- `storage`：保存本地元数据历史和最新 IP 风险结果。
- `https://chatgpt.com/*`：仅在 ChatGPT 网页版运行 content script。
- `https://api.ipify.org/*`、`https://api64.ipify.org/*`：查询公网 IP。
- `https://scamalytics.com/*`：查询公网 IP 风险信息。
