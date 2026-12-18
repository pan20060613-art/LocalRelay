# LocalRelay 威胁模型 · Threat model

**0.1.0-alpha** · [中文](#zh) · [English](#en) · [安全报告 / Reporting](../SECURITY.md)

<a id="zh"></a>
## 中文

LocalRelay 在个人 iPhone 的 Surge 中处理 Siri 单轮文字问答和写作工具首次撰写。需要保护的内容包括 API 密钥、解密证书私钥、提问和回答、原始身份信息及 API 用量。以下说明基于代码与配置。尚未完成真机验证。

**默认自检只验证这一条请求。** `Provider=check`、`Key` 为空时，脚本对接受的输入在本机合成回应，脚本不会调用模型。语音识别、Apple 系统服务、千问扩展的其他接口及系统重试均在脚本控制范围之外。若内容必须完全留在设备内，请勿通过此入口输入。

### 数据流与信任边界

| 边界 | 可见数据与处理 | 剩余风险 |
|---|---|---|
| iOS → Surge | 对 `prod-yabuli.qianwen.com` 启用 HTTPS 解密。Surge 能看到原始请求头、正文及可能的身份凭据。 | 解密范围是整个主机，脚本仅匹配特定路径。其他服务和绕开 Surge 的连接不受此模块保护。 |
| Surge → `LocalRelay.js` | 脚本检查请求路径、客户端标记、协议结构和单条文本。识别出的追问、附件、视觉请求或格式错误会被终止。 | 本机来源限制和请求头无法验证系统进程身份。同机应用仍可能触发付费调用。 |
| 模块参数 → 脚本 | `LocalRelay.sgmodule` 提供服务商和密钥。脚本不主动记录或持久化对话。 | [Surge 会保存并回显模块参数](https://manual.nssurge.com/profile/module.html)。可访问配置、流量记录或解密环境的人可能看到密钥与正文。 |
| 脚本 → 所选服务商 | 每次脚本执行最多发出一次 HTTPS POST。服务商收到本次处理后的正文、固定指令、模型参数和认证头。脚本不复制入站身份头、Cookie、设备字段或工具声明。 | 服务商可以处理正文并获得网络元数据。文本中包含的姓名、原文、历史或秘密仍可能传出。超时后也可能产生费用。 |
| 服务商 → 脚本 → iOS | 脚本从符合预期的回复中提取文字，合成本地事件流。不会执行模型工具。调用失败时，Siri 可显示本地错误码，撰写会终止。 | 模型可能复述隐私、给出错误建议或生成误导性链接。插入文档或发送前请审阅。 |

### 安全运行条件

1. 仅从可信来源安装并检查两个本地文件。与文件一起提供的哈希只能核对版本。请使用自管、独立的 Surge 配置，关闭共享、抓包、远程控制及无关改写。只信任自己控制的证书，保管好私钥。模块会覆盖当前解密主机及客户端来源列表。
2. 保持[规则模式](https://manual.nssurge.com/rules/overview.html)。模块使用 `REJECT,extended-matching` 拦截该目标主机未被脚本处理的请求。直连或全局模式会跳过规则。其他重写、竞争脚本、证书固定、系统改用新域名或 Surge 停用，都可能让功能失效或使原生流量绕过保护。切换配置前先关闭系统千问扩展。
3. 在线模式只使用可单独撤销的受限密钥并监控用量。脚本关闭自动重定向和自动 Cookie，保留服务端证书校验，未设置备用提供商。请求使用当前网络策略。[Surge 流量查看器](https://manual.nssurge.com/scripting/api.html)可显示脚本请求。若无法接受手机端持钥风险，请保持空密钥。
4. 上游协议可能变化。严格检查会拒绝部分合法输入。过滤器无法可靠识别纯文字中的追问、画图意图或所有敏感信息。出现异常时先停止使用，勿放宽解密范围或关闭证书校验。

<a id="en"></a>
## English

LocalRelay handles single-turn Siri text questions and initial Writing Tools drafts through Surge on a personal iPhone. Assets include the API key, certificate private key, prompts, answers, original credentials and API usage. This assessment describes the code and configuration. Device validation remains pending.

**A successful check covers one request.** With `Provider=check` and an empty `Key`, the script answers accepted input locally without calling a model. Speech recognition, Apple services, other Qwen endpoints and system retries are outside its control. Keep content requiring strict on-device processing out of this workflow.

### Data flow and trust boundaries

| Boundary | Data and processing | Residual risk |
|---|---|---|
| iOS → Surge | Surge decrypts HTTPS for `prod-yabuli.qianwen.com` and can see original headers, bodies and credentials. | Decryption covers the host. Only selected paths trigger the script. Other services and traffic outside Surge remain beyond its reach. |
| Surge → `LocalRelay.js` | The script validates the path, client markers, protocol structure and single text input. It aborts recognized follow-ups, attachments, visual requests and malformed inputs. | Loopback addresses and headers cannot authenticate an iOS process. Another local app may trigger charges. |
| Module settings → script | `LocalRelay.sgmodule` supplies the provider and key. The script does not log or persist conversations. | [Surge saves and displays module parameters](https://manual.nssurge.com/profile/module.html). Access to settings, captures or the decryption environment may expose the key or text. |
| Script → selected provider | Each run makes at most one HTTPS POST with the processed text, fixed instructions, model settings and an authentication header. The script omits incoming identity headers, cookies, device fields and tool declarations. | The provider receives the text and network metadata. Names, quoted documents, history or secrets embedded in text may leave the device. Timeouts may still incur charges. |
| Provider → script → iOS | The script turns validated response text into a local event stream. It executes no model tools. A failed call may produce a local Siri error code. Compose aborts on failure. | Model output may repeat private content, give bad advice or include misleading links. Review it before inserting or sharing. |

### Operating assumptions

1. Inspect both local files from a trusted source. Bundled checksums establish version consistency only. Use an isolated Surge profile under your control. Disable sharing, capture, remote access and unrelated rewrites. Protect the private key of your own trusted certificate. The module replaces the profile's MITM host and client-source lists.
2. Use [Rule-Based mode](https://manual.nssurge.com/rules/overview.html). The module relies on `REJECT,extended-matching` for matching requests the script does not handle. Direct and Global skip rules. Other rewrites, competing scripts, certificate pinning, new destinations or an inactive Surge session can break interception or leave native traffic unprotected. Disable the system Qwen extension before switching profiles.
3. Use a dedicated, restricted, revocable key and monitor usage. The script disables automatic redirects and cookies, verifies server certificates and has no alternate provider. Network routing follows the active configuration. Script requests appear in the [Surge traffic viewer](https://manual.nssurge.com/scripting/api.html). Leave the key empty if you cannot accept client-side storage risks.
4. Protocol changes may cause valid requests to be refused. Text filters cannot reliably detect follow-up intent, image requests or all sensitive information inside a string. Stop on unexpected behavior. Keep the decryption scope narrow and certificate verification enabled.

## 在线目的地与数据处理 · Online destinations and data handling

| Provider | HTTPS host | 认证头 / Auth header | 数据处理 / Data handling |
|---|---|---|---|
| `openai` | `api.openai.com` | `Authorization` | `store: false` 仍可能有滥用监测记录。Abuse monitoring may still apply. [OpenAI](https://developers.openai.com/api/docs/guides/your-data) |
| `gemini` | `generativelanguage.googleapis.com` | `x-goog-api-key` | 请核对所用服务层级的条款。Check the terms for your service tier. [Google](https://ai.google.dev/gemini-api/terms) |
