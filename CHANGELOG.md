# LocalRelay 更新记录 / Changelog

## 0.1.0-alpha · 预发布 / Prerelease

- 精简到本地 Surge 模块、一个可读的请求脚本和两个固定模型。只支持单轮纯文本及首次撰写。
- 默认使用无密钥自检，拒绝已识别的附件、多轮及未知协议输入。每次脚本执行最多一次模型请求。
- 移除远程脚本、第三方中转、原项目管理面板、账号显示、图片处理与会话持久化。
- 补充离线测试、威胁分析和真机验收表。真机与真实服务验证仍待完成。

This prerelease adapts [SirilLM/siri-llm at 0fd6af2](https://github.com/SirilLM/siri-llm/tree/0fd6af2cae7eabab5ed1506601be446c8afde7b0).
It ships a local Surge module and one readable script. The default check uses no model key.
It only handles a single text turn or an initial draft. The fork removes remote scripts, third-party relays, stored sessions, media handling and the management panel.
See [verification notes](docs/REVIEW.md) for the tested scope. Device validation remains pending.
