# 贡献与验证 · Contributing

## 中文

1. 只在干净的开发副本工作。请勿提交个人配置、证书、密钥、截图、抓包、设备标识、个人文字或填过的验收表。安全问题请按 [SECURITY.md](SECURITY.md) 私下报告。
2. 使用 Node.js 22 或 24，文件保存为 UTF-8 和 LF。修改转发逻辑时，先加入合成输入的回归测试，说明新增的目的地、权限、失败路径和隐私影响。保留默认空密钥自检，禁止在测试中调用真实服务。
3. 变更运行文件时，先审查差异。确认后同步更新两套测试中的固定哈希及中英安装说明、复核记录和版本状态。新文件须明确列入 [仓库检查脚本](tests/repository.cjs) 的文件清单。哈希更新本身不能证明改动安全。
4. 从根目录执行下面的命令并检查清单差异。第一条只供已审阅内容的维护者更新清单。普通用户从第二条开始。将模拟与实机观察分开报告。

```sh
node tests/repository.cjs --write
node tests/repository.cjs
node tests/verify.cjs
```

## English

Use a clean development tree, UTF-8 and LF. Keep private profiles, keys, certificates, screenshots, captures, IDs, prompts and completed checklists out of contributions. Use [private reporting](SECURITY.md) for security issues.

Add synthetic regression cases before changing forwarding behavior. Describe destinations, permissions, failure handling and privacy implications. Preserve the default empty-key check. Never use live services for automated tests.

Review runtime diffs before intentionally updating pinned hashes in both test suites, installation guides, release status and review notes. Add new files to the explicit inventory in [repository.cjs](tests/repository.cjs). With Node.js 22 or 24, use the first command above only to refresh a reviewed manifest. Inspect its diff, then run both verification commands. Distinguish simulations from device observations.
