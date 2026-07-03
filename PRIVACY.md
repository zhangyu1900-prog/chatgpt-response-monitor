# 隐私说明

`chatgpt-response-monitor` 的设计目标是：只观测交互元数据，不收集聊天内容。

## 本地保存的数据

扩展会在 `chrome.storage.local` 中保存以下元数据：

- 交互 id
- 开始、首响、完成和失败时间戳
- 请求通道类型：`fetch`、`xhr` 或 `websocket`
- 状态和错误分类
- 当前公网 IP
- IP 风险分、风险来源和公开风险字段
- 数据源可解析到的公开地理位置字段
- 可选的 proxycheck.io API key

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
- `https://proxycheck.io/v3/<IP>?vpn=1&asn=1&risk=1`
- `https://api.ipapi.is/?q=<IP>`

IP 风险查询必然会把待查询的公网 IP 发送给对应数据源。扩展不会向这些服务发送聊天内容、prompt、回复正文、cookie 或账号标识。

如果你在 popup 中保存 proxycheck.io API key，扩展会在查询 proxycheck.io 时使用该 key。key 只保存在本机 `chrome.storage.local` 中，不会写入聊天历史、元数据记录或仓库文件。

## 数据清理

你可以在扩展 popup 中点击“清空”删除本地历史记录。你也可以点击“清除”删除 proxycheck.io API key，或在浏览器扩展设置中移除扩展数据。

## 权限说明

- `storage`：保存本地元数据历史、最新 IP 风险结果和可选 proxycheck.io API key。
- `https://chatgpt.com/*`：仅在 ChatGPT 网页版运行 content script。
- `https://api.ipify.org/*`、`https://api64.ipify.org/*`：查询公网 IP。
- `https://proxycheck.io/*`：查询 IP 风险分、代理/VPN/Tor 标记和地理位置。
- `https://api.ipapi.is/*`：在主数据源不可用时查询 fallback IP 风险和地理位置字段。