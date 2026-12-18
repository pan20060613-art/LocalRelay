# LocalRelay 0.1.0-alpha · 安全复核与测试 / Review and tests

**2026-12-18 · Windows · Node.js 24.13.0 · 离线验证**
[中文](#zh) · [English](#en) · [威胁模型 / Threat model](THREAT-MODEL.md) · [MIT](../LICENSE)

| 文件 / File | SHA-256 |
| --- | --- |
| [LocalRelay.js](../Surge/LocalRelay.js) | `5c6910335738593dd8328a55ed9d412bb3df15fe39846f3056b3cafbe2fbae7d` |
| [LocalRelay.sgmodule](../Surge/LocalRelay.sgmodule) | `0a06eef07cb3fc59e1ae333d153a22d7ba51a603db9b3eeebe0a23434a3e87ed` |

<a id="zh"></a>

## 结论与证据

**可交由设备所有者做受控验收，真实兼容性待确认。** 独立于实现工作的另一名 AI 审查者复核了两份运行文件并单独执行检查。把更名前后的名称、版本、描述、引用路径、提示和占位地址统一后，两份文件均逐字节一致。此项工作没有第三方机构认证。

| 测试 | 结果 | 覆盖范围 |
| --- | --- | --- |
| [模块模板](../tests/verify.cjs) | 60/60 | 文件哈希、模块配置与参数插值、两类入口、三种模式及异常输入。计数为模板模拟次数。 |
| [主测试](../tests/run.cjs) | 180/180 | 文字边界、密钥限制、请求与响应、超时、回调、异常与拒绝分支。 |
| [独立检查](../tests/independent.cjs) | 67/67 | 10 项静态检查、54 次脚本模拟、3 次外发请求等同性比较。 |

三组测试有重叠。开发早期有 9 个异常样例仍会触发模型请求，涉及额外会话字段、工具、错误标记和无效媒体类型等。收紧检查后，复测样例均在构造模型请求前停止。未在通过的样例中发现复制原始凭据、跨服务商重试或主动转回千问的行为。

本次只对合成数据运行本地脚本。未使用真实密钥、私人流量或付费接口。Node 模拟器无法验证 Surge 的实际执行顺序、系统证书信任、Siri 展示、源进程身份、上游协议、计费或数据留存。本报告记录本地测试结果，云端检查请见 [GitHub Actions](https://github.com/pan20060613-art/LocalRelay/actions)。请记录[真机验收](DEVICE-TEST.zh-CN.md)并保留未确认项。

<a id="en"></a>

## Scope and limitations

The prerelease is ready for controlled device evaluation. An AI reviewer separate from implementation checked both runtime files and independently ran the checks. Normalizing the planned rebranding, paths, descriptions, messages and placeholder URL yielded byte-identical runtime files relative to the previously reviewed build. No third-party certification was obtained.

The local results above cover 60 template simulations, 180 primary checks and 67 independent checks. The last set combines 10 static checks, 54 simulations and 3 outbound request comparisons. Coverage overlaps. Nine earlier malformed cases triggered model requests before validation was tightened. The regression cases now stop before a model call.

The simulated calls used synthetic fixtures and dummy responses. No real keys, provider accounts, private captures, iPhone traffic or live model requests were used. Surge rule order, trust, the actual caller, display, protocol compatibility, data retention and billing require separate evidence. For hosted checks, see [GitHub Actions](https://github.com/pan20060613-art/LocalRelay/actions). See the [device checklist](DEVICE-TEST.md).

## 离线复现 / Reproduce locally

在可信的完整目录中执行。Node 的 VM 无法安全隔离不可信代码。同包哈希只能检查一致性。请通过独立可信渠道核对来源。
Run from a complete, trusted source tree. Node’s VM cannot safely isolate untrusted code. A bundled manifest alone cannot authenticate a publisher.

```sh
node tests/repository.cjs
node tests/verify.cjs
```

第二条命令已包含独立脚本。若只想复跑该脚本，在根目录执行 `node tests/independent.cjs`。
The second command also runs the independent suite. To repeat that suite alone, run `node tests/independent.cjs` at the root.
