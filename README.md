# LocalRelay

[English](README.en.md) · [中文安装与恢复](docs/INSTALL.zh-CN.md) · [真机验收](docs/DEVICE-TEST.zh-CN.md) · [安全复核](docs/REVIEW.md)

在个人 iPhone 上，用本地 Surge 脚本处理 Siri 发给千问扩展的**单轮纯文本问题**和写作工具的**首次撰写**。可以先验证请求是否被拦截，再选择用自己的 OpenAI 或 Gemini API 密钥发送文字。

**0.1.0-alpha · 实验性预发布版 · 真机待验收**
目标环境为 iPhone、iOS 27.3.x、Surge iOS 6.1+ 和已启用的系统千问扩展。离线模拟已通过。尚未确认真实路由、界面显示、模型权限或计费。

> **先保持 `Provider=check`，让 `Key` 留空。** 手机上需要为本机生成的 CA 开启系统级信任。Surge 会保存并可回显模块参数。若无法接受这些风险，只做电脑离线测试。勿将密钥写入源码、仓库或问题报告。

## 从哪里开始

1. 在可信的完整源码包根目录运行以下命令。使用 Node.js 22 或 24，无需 npm、手机、证书或 API 密钥。先核对[文件清单](SHA256SUMS.txt)与[复核记录](docs/REVIEW.md)。

   ```sh
   node tests/repository.cjs
   node tests/verify.cjs
   ```

2. 按[安装指南](docs/INSTALL.zh-CN.md)准备独立的本地配置。只将 [LocalRelay.sgmodule](Surge/LocalRelay.sgmodule) 和 [LocalRelay.js](Surge/LocalRelay.js) 放到当前配置文件旁。保持规则模式，关闭抓包、共享和配置同步。
3. 先关闭 MITM 验证域名拒绝规则，再核对专用证书和解密范围。打开 MITM 后用无隐私的测试句调用扩展。预期显示 **LocalRelay 自检通过，未调用模型。** 若出现真实回答，停止输入，先关闭系统千问扩展，再按指南退出。
4. 按[验收表](docs/DEVICE-TEST.zh-CN.md)记录结果。仅当 A1、A2、A3、A6 通过，且地区、账户、用途和费用上限都合适时，才考虑在线测试。撰写另需 A5 通过。每次只启用一把受限、可撤销的密钥。

## 三种模式

| `Provider` | 脚本的处理方式 | 密钥 |
| --- | --- | --- |
| `check`（默认） | 对有效输入返回固定的本地提示 | 必须留空 |
| `openai` | 通过 OpenAI Responses API 请求 `gpt-6-luna` | 独立的项目密钥 |
| `gemini` | 通过 Gemini API 请求 `gemini-3.5-flash-lite` | 仅限 Gemini API 的专用密钥 |

在线模式会把通过检查的正文发给所选服务商，可能计费。手机的销售地区不能证明 API 使用资格，聊天会员也不能证明有可用 API 余额。请先核实 [OpenAI 地区](https://help.openai.com/en/articles/7947663-chatgpt-and-openai-api-supported-countries-and-territories)、[Gemini 地区](https://aistudio.google.com/docs/available-regions)和 [Gemini 用途限制](https://aistudio.google.com/docs/terms)。

## 请求怎样流转

```mermaid
flowchart TD
    I["Siri 或写作工具的千问请求"] --> S["本机 Surge 规则模式与指定主机解密"]
    S -->|"路径匹配"| V{"单条文字及参数有效？"}
    S -.->|"交给普通规则的同主机流量"| X["域名拒绝规则"]
    V -->|"否"| F["中止或显示本地错误"]
    V -->|"check"| C["本机固定自检提示"]
    V -->|"openai"| O["OpenAI API"]
    V -->|"gemini"| G["Gemini API"]
    O --> R{"响应有效？"}
    G --> R
    R -->|"是"| T["文字返回原界面"]
    R -->|"否"| F
```

这张图只描述经过当前 Surge 配置的目标流量。脚本每次执行最多主动提交一次模型请求。系统语音、登录、系统重试及其他网络连接不受脚本控制。Surge 停用、模式切换或域名变化可能使拦截失效。

输入上限为 4,000 个 UTF-16 码元，响应预算为 1,024 tokens。已识别的多轮会话、附件和未知结构会被拒绝。无跨应用权限、图片处理、工具执行、历史记忆或系统模型替换功能。脚本不能识别纯文字中的全部敏感内容。

## 资料与来源

- [隐私和数据处理](PRIVACY.md) · [威胁模型](docs/THREAT-MODEL.md) · [私下报告安全问题](SECURITY.md)
- [变更记录](CHANGELOG.md) · [贡献与复测](CONTRIBUTING.md) · [MIT 许可证](LICENSE)
- 基于 [SirilLM/siri-llm 的 0fd6af2 版本](https://github.com/SirilLM/siri-llm/tree/0fd6af2cae7eabab5ed1506601be446c8afde7b0)，沿用部分语音前缀处理、标识符和事件流构造逻辑。保留上游版权声明。移除了远程脚本、管理面板、中转、图片处理和会话存储。

LocalRelay 是独立社区项目，与 Apple、阿里巴巴、Surge、OpenAI 或 Google 均无官方隶属关系。
