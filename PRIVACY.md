# LocalRelay 隐私说明 · Privacy

**0.1.0-alpha** · [威胁模型 / Threat model](docs/THREAT-MODEL.md) · [安全报告 / Security reports](SECURITY.md)

## 中文

LocalRelay 不提供后台服务器、遥测或更新检查。电脑离线测试使用合成数据。手机端运行涉及不同的信任边界。

| 环节 | 可能接触的数据 |
| --- | --- |
| 系统和扩展 | 语音识别、账户登录和独立网络请求仍由系统或相关服务处理。即使在自检模式也只使用虚构文字。 |
| 本机 Surge | 解密范围覆盖 `prod-yabuli.qianwen.com` 整个主机。Surge 能看到请求头、正文及模块密钥，可保留参数及流量信息。 |
| `check` | 对有效输入，脚本只构造本地提示，不调用模型。 |
| `openai` 或 `gemini` | 脚本向所选服务商发送清理后的整段正文、固定指令、模型参数和对应认证头。服务商还能获得网络元数据。姓名、文档原文或秘密可能藏在纯文本里。 |
| 回答 | 脚本提取文字，交还原界面。系统、目标文档或服务商可能保留内容。 |

脚本不主动保存聊天记录或记录请求，不把入站 Cookie、原始认证头、设备字段或工具声明复制进模型请求。OpenAI 请求设置 `store: false`，仍可能存在安全日志。请核对 [OpenAI 数据控制](https://developers.openai.com/api/docs/guides/your-data)、[Gemini 条款](https://aistudio.google.com/docs/terms)、[Surge 参数存储](https://manual.nssurge.com/profile/module.html)和 [Surge 隐私说明](https://nssurge.com/legal/privacy/)。

不要输入必须保密的内容。避免同步、共享配置或捕获流量。停止使用时先关千问扩展，清空参数，撤销测试密钥，再移除专用证书和配置。清空手机上的参数不能删除第三方留存，相关请求需通过对应服务商处理。详见[卸载步骤](docs/INSTALL.zh-CN.md#remove)。

## English

LocalRelay operates no backend, analytics or update service. The offline tests use synthetic fixtures. On an iPhone, different parties may see different data.

- iOS and the extension may use their own services for speech, sign-in and separate requests, including during a local check.
- Surge decrypts the entire `prod-yabuli.qianwen.com` host. It can see original headers, text and the module key. Parameters and traffic information can persist.
- In `check`, the script returns a local message for accepted input without contacting a model. In `openai` or `gemini`, the chosen provider receives the processed text, fixed instructions, model parameters and its authentication header. Network metadata is also visible. Plain text can contain secrets.
- The script returns text to the original interface. The OS, destination document or provider may keep copies.

The script does not persist chat history, log requests or copy inbound cookies, authorization headers, device fields or tool declarations into the model call. OpenAI’s `store: false` can still allow safety logs. Review [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data), [Gemini terms](https://aistudio.google.com/docs/terms), [Surge module settings](https://manual.nssurge.com/profile/module.html) and [Surge privacy](https://nssurge.com/legal/privacy/).

Avoid sensitive prompts, profile sync, sharing and capture. Disable the Qwen extension first, clear parameters, revoke test keys and remove the dedicated CA and profile following the [removal guide](docs/INSTALL.md#9-pause-or-remove-localrelay). For copies held by a service, contact that provider.
