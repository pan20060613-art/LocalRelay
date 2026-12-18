![LocalRelay · Siri 与写作工具的 GPT 和 Gemini 接入实验](assets/cover.jpg)

[**下载 v0.1.0-alpha**](https://github.com/pan20060613-art/LocalRelay/releases/tag/v0.1.0-alpha)　·　[安装与卸载](docs/INSTALL.zh-CN.md)　·　[真机验收](docs/DEVICE-TEST.zh-CN.md)　·　[English](README.en.md)

**LocalRelay** 让你用自己的 API 密钥，为国行 iPhone 上的 Siri 单轮问答和写作工具首次撰写选择 GPT 或 Gemini。它在本机 Surge 中运行，只处理发往千问扩展的特定文字请求。

**实验性预发布版 · 真机待验证**　[离线测试](https://github.com/pan20060613-art/LocalRelay/actions/workflows/verify.yml)已通过。实际拦截、界面显示、模型访问与计费仍待验证。

适用条件包括 iOS 27.3.x、Surge iOS 6.1+ 和已启用的系统千问扩展。

> [!IMPORTANT]
> **先用 `Provider=check`，让 `Key` 留空。** 真机测试需要在系统中完全信任本机生成的根证书。Surge 会保存模块参数，并可再次显示密钥。若无法接受这些风险，可以只做电脑离线测试。

## 能用它做什么？

| 入口 | 支持的请求 | 功能边界 |
| --- | --- | --- |
| Siri | 新对话中的一次纯文字提问 | 不保存对话记忆，不支持连续追问或跨应用操作 |
| 写作工具 | 在「创作／撰写」中生成第一版文字 | 不支持后续改写、校对或摘要 |
| 本地自检 | 对符合要求的请求显示固定提示 | 脚本不调用模型，系统语音和登录仍可能联网 |

Apple 智能的系统模型保持不变。脚本不执行工具，也不处理照片或文件。每次接受一条文字，最多 4,000 个 UTF-16 码元，输出预算为 1,024 tokens。

## 先用空密钥验证拦截

1. 先阅读[安装指南](docs/INSTALL.zh-CN.md)。建立独立的本地配置，选择规则模式，关闭抓包、共享和配置同步。手机只需 [LocalRelay.sgmodule](Surge/LocalRelay.sgmodule) 和 [LocalRelay.js](Surge/LocalRelay.js) 两个文件，与当前配置放在同一目录。
2. 保持密钥为空。先关闭 MITM 验证域名拒绝规则，再按指南核对专用证书、解密范围和来源限制。启用 MITM 后，新开 Siri 会话，明确调用千问扩展。
3. 说「问千问，请列出三种树」。自检成功时，你会看到这句固定提示。

   **LocalRelay 自检通过，未调用模型。**

   如果 Siri 真的列出了树名，或你无法确认请求发往何处，请停止输入，先关闭系统千问扩展，再按指南退出。

自检提示只说明脚本在本机回应了这一次请求。请按[验收表](docs/DEVICE-TEST.zh-CN.md)逐项记录结果。A1、A2、A3 和 A6 通过后再考虑在线测试，测试撰写另需 A5 通过。

## 选择一个模型

| `Provider` | 脚本行为 | `Key` |
| --- | --- | --- |
| `check`（默认） | 返回本地自检提示 | 必须留空 |
| `openai` | 通过 OpenAI Responses API 调用 `gpt-6-luna` | 独立的项目密钥 |
| `gemini` | 通过 Gemini API 调用 `gemini-3.5-flash-lite` | 仅限 Gemini API 的专用密钥 |

**在线模式会把通过检查的正文发给所选服务商，可能产生费用。** 请避开敏感内容。只用一把受限、可撤销的专用密钥，先核实 API 余额、模型权限和费用上限。不要把密钥写进源码、仓库或问题报告。

购买国行设备或开通聊天会员并不保证能使用 API。请按实际所在地、账户和用途核对 [OpenAI 支持地区](https://help.openai.com/en/articles/7947663-chatgpt-and-openai-api-supported-countries-and-territories)、[Gemini 支持地区](https://aistudio.google.com/docs/available-regions)和 [Gemini 条款](https://aistudio.google.com/docs/terms)。条件不符时跳过在线测试。

<details>
<summary><strong>查看请求流程与拦截范围</strong></summary>

```mermaid
flowchart TD
    I["Siri 或写作工具的千问请求"] --> S["本机 Surge 规则模式与指定主机解密"]
    S -->|"路径匹配"| V{"单条文字及参数有效？"}
    S -.->|"同一主机进入普通路由的流量"| X["域名拒绝规则"]
    V -->|"否"| F["中止或显示本地错误"]
    V -->|"check"| C["本机固定自检提示"]
    V -->|"openai"| O["OpenAI API"]
    V -->|"gemini"| G["Gemini API"]
    O --> R{"响应有效？"}
    G --> R
    R -->|"是"| T["文字返回原界面"]
    R -->|"否"| F
```

脚本每次执行最多主动提交一次模型请求，会拒绝识别出的追问、附件及未知结构。系统重试和其他网络连接不受脚本控制。停用 Surge、切换模式或系统改用新域名都可能使拦截失效。

</details>

<details>
<summary><strong>在电脑上离线验证</strong></summary>

核对[文件清单](SHA256SUMS.txt)与[安全复核记录](docs/REVIEW.md)。在可信的完整源码目录中使用 Node.js 22 或 24 执行下面两条命令，无需安装依赖、连接手机或提供密钥。

```sh
node tests/repository.cjs
node tests/verify.cjs
```

</details>

## 安全与开源

[隐私说明](PRIVACY.md) · [威胁模型](docs/THREAT-MODEL.md) · [私下报告漏洞](SECURITY.md) · [安全复核](docs/REVIEW.md)

[更新记录](CHANGELOG.md) · [参与贡献](CONTRIBUTING.md) · [项目图标](assets/logo.png) · [MIT 许可证](LICENSE)

本项目基于 [SirilLM/siri-llm 的 0fd6af2 版本](https://github.com/SirilLM/siri-llm/tree/0fd6af2cae7eabab5ed1506601be446c8afde7b0)，保留上游版权声明，并沿用部分语音前缀处理、标识符生成与事件流构造逻辑。移除了远程脚本、管理面板、第三方中转、图片处理和会话存储。

LocalRelay 是独立社区项目，与 Apple、阿里巴巴、Surge、OpenAI 或 Google 均无官方隶属关系。
