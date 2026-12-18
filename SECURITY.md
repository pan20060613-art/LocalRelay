# LocalRelay 安全政策 · Security policy

**0.1.0-alpha · 尚未完成真机验证。** 请先保持 `Provider=check`，清空 `Key`。若怀疑密钥已泄露，立即在服务商处撤销并检查用量。清空本地参数无法撤销密钥。

## 私下报告

若发现意外转发、密钥暴露、未经授权的模型调用或拦截失效，请优先在项目仓库使用 **Security and quality → Report a vulnerability**。只有仓库启用了[GitHub 私密漏洞报告](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately)才有此入口。若入口不可用，可在公开 Issue 中仅询问如何私下联系维护者，等待确认后再发送细节。不要在公开 Issue、讨论或拉取请求中披露漏洞细节。

- 请写明版本或提交、iOS 与 Surge 版本、运行模式、影响、预期与实际结果，以及用虚构文字复现的最少步骤。注明是模拟还是真机观察。
- 即使私下报告，也请勿附真实密钥、请求头、个人对话、证书私钥、配置导出、原始抓包或未脱敏截图。请仅在自己有权测试的环境中验证。
- 若怀疑原生请求正在绕过拦截，请停止提问，先关闭系统千问扩展，再停用模块或切换 Surge 配置。风险范围见[威胁模型](docs/THREAT-MODEL.md)。

## Private reporting

**0.1.0-alpha has not completed device testing.** Start with `Provider=check` and an empty `Key`. If you suspect a key leak, revoke the key with the provider immediately and review usage. Clearing the local value leaves the credential active.

Report unexpected forwarding, exposed credentials, unauthorized model calls or failed interception through **Security and quality → Report a vulnerability** on the project repository when [GitHub private vulnerability reporting](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately) is enabled. If that option is missing, a public issue may ask only how to reach a maintainer privately. Wait for a confirmed channel before sharing details. Keep vulnerability details out of public issues, discussions and pull requests.

- Include the version or commit, iOS and Surge versions, operating mode, impact, expected and observed behavior, and minimal steps using synthetic text. Distinguish simulation from device observations.
- Even in private, omit real keys, request headers, personal conversations, certificate private keys, exported profiles, raw traffic captures and unredacted screenshots. Test only where authorized.
- If interception appears to fail, stop sending prompts. Disable the system Qwen extension before disabling the module or switching Surge profiles. See the [threat model](docs/THREAT-MODEL.md).
