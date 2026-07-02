# 贡献指南

感谢你愿意改进 `chatgpt-response-monitor`。

## 开发环境

```bash
npm install
npm test
npm run check
```

## 基本原则

- 保持元数据优先，不保存 prompt、回复正文、请求体或响应体。
- 不要无理由扩大站点权限。
- 不要新增主动测速请求，除非隐私说明和 README 同步更新。
- 行为变更需要补测试。
- pull request 尽量小而清晰。

## 提交前检查

提交前请运行：

```bash
npm run check
```

该命令会运行单元测试，并对主要 JavaScript 文件做语法检查。

## 手动测试

涉及扩展行为的改动，请至少手动检查：

- 未打包加载扩展是否成功。
- `https://chatgpt.com` 页面浮窗是否出现。
- 普通回复是否更新首响。
- popup 是否能展示最新记录。
- “刷新 IP”和“清空”按钮是否可用。
- `chrome.storage.local` 中是否没有聊天正文类数据。

## 分支和提交

建议使用简短分支名，例如：

```text
feat/gemini-support
fix/scamalytics-parser
docs/privacy-notes
```

提交信息建议使用：

```text
feat: add vpn latency indicator
fix: avoid storing unsafe event fields
docs: update privacy notes
```
