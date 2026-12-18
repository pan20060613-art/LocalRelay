# Install and remove LocalRelay

**0.1.0-alpha · iPhone · iOS 27.3.x · Surge iOS 6.1 or later**

[简体中文](INSTALL.zh-CN.md) · [Device test checklist](DEVICE-TEST.md) · [Security and privacy](../SECURITY.md)

LocalRelay handles a single text question sent to the Qwen extension through Siri, or an initial **Compose** request in Writing Tools. The script runs on your iPhone. In online mode it sends the accepted text to one external API. It cannot add Siri AI permissions, read across apps, or replace the system’s speech processing.

**This alpha has no verified iPhone test results.** The steps below describe expected behavior. Leave the key blank until the blocking test and the local check both pass. A normal answer during the local check is a reason to **stop**.

## 1. Decide where to stop

- **Offline review** needs only a trusted copy of the files. You can run the simulated tests without Surge, a certificate, an account, or a key.
- **Device testing** requires your own compatible, unmanaged iPhone. It involves a local VPN and system-wide trust in a certificate authority (CA). Siri, sign-in, and other system services may still use the network during a local check. Use only disposable, nonsensitive text.
- **Online use** also requires an eligible location, account, use case, and API project. Check the [OpenAI supported regions](https://help.openai.com/en/articles/7947663-chatgpt-and-openai-api-supported-countries-and-territories) or [Gemini API regions](https://aistudio.google.com/docs/available-regions) before proceeding. At the time of review, neither listed mainland China. **If you are in mainland China, skip live provider tests.** A phone’s market of purchase does not determine your API eligibility. [Gemini API terms](https://aistudio.google.com/docs/terms) require users to be at least 18 and limit use to professional or business development purposes.

If you cannot accept system-wide CA trust, disclosure of prompt text to a provider, or a recoverable API key on your phone, stay with offline review. Do not replace a network profile required by your school or employer.

## 2. Check the files offline

Extract the archive and open a terminal in the folder containing `Surge/`, `tests/`, and [SHA256SUMS.txt](../SHA256SUMS.txt). In Windows PowerShell, run these commands.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\Surge\LocalRelay.js
Get-FileHash -Algorithm SHA256 -LiteralPath .\Surge\LocalRelay.sgmodule
```

Compare both complete hashes with the manifest, ignoring letter case. Stop on any mismatch. A manifest in the same archive can identify a mismatch but cannot authenticate the publisher by itself.

Review [the script](../Surge/LocalRelay.js) and [the module](../Surge/LocalRelay.sgmodule). With Node.js 22 or later, run the [offline verifier](../tests/verify.cjs) from the same directory.

```sh
node tests/repository.cjs
node tests/verify.cjs
```

Expect `Offline checks passed`. No npm installation or live API request is required. The tests simulate requests. They cannot verify the certificate, traffic routing, compatibility with your phone, Siri’s display, or your provider account.

## 3. Prepare a separate local profile

1. Confirm [Apple Intelligence support](https://support.apple.com/en-us/127035) and iOS 27.3 or a 27.3 patch release. Set Siri and the device to the same supported language, Simplified Chinese or English. Wait for the device models to download. In **Settings → Apple Intelligence & Siri**, [set up Qwen](https://support.apple.com/en-cn/guide/iphone/iph00fd3c8c2/27/ios/27) using the official sign-in flow. Keep **Confirm Requests** on. LocalRelay does not handle sign-in.
2. In [Surge iOS 6.1 or later](https://nssurge.com/surge-ios-6/release-notes/), record your current profile and outbound mode. Create a separate, locally stored profile you control, such as `LocalRelay-Test`. Select **Rule-Based** mode. **Direct** and **Global** bypass the rule table. Keep MITM off for now.
3. Use a clean profile without subscriptions, other modules, remote scripts, rewrites, or Map Local rules. Disable proxy sharing, external control, and debug logging. Stop all [HTTP Capture](https://manual.nssurge.com/tools/http-capture.html) sessions. Capture can save headers and bodies to disk and extend decryption beyond the configured host.
4. Confirm that the profile, scripts, and parameters stay out of [cloud sync](https://nssurge.com/legal/privacy/) and shared folders. Transfer only the two original files below, with no secrets added. You can extract a trusted archive in **Files → On My iPhone**. On Windows, [Apple Devices file sharing](https://support.apple.com/en-us/120402) is another option if Surge appears in the app list.
5. Locate the **active profile directory** in Surge. Place both files directly beside the test profile using the local file controls available in your version. The layout below is relative. Menu labels and folder visibility can vary.

```text
Active profile directory/
├── LocalRelay-Test.conf     Your own profile, name may vary
├── LocalRelay.sgmodule
└── LocalRelay.js
```

Surge discovers [local modules](https://manual.nssurge.com/profile/module.html) in the profile directory and resolves [relative script paths](https://manual.nssurge.com/scripting/overview.html) from there. Avoid an extra `Surge/` folder. If you cannot access that directory locally, stop. Do not substitute a remote script or put credentials into either file.

6. Reload the profile. In **Modules**, find **LocalRelay**, open its parameters, and set `Provider` to `check`. Leave `Key` completely empty. Enable only LocalRelay and apply the profile.
7. Start Surge and allow its local VPN if iOS prompts you. Confirm the active profile, Rule-Based mode, and **MITM off**. Other VPNs may interfere. Other requests to the same host can also be blocked.

## 4. Test the blocking rule before trusting a CA

With the module active, MITM **off**, and the key **empty**, start a new Siri conversation and say **“Ask Qwen to list three types of trees.”** In Chinese, try **“问千问，请列出三种树。”** Confirm that Siri selected the extension.

The extension should fail temporarily. In Surge’s recent requests, look for **both** `prod-yabuli.qianwen.com` and the **REJECT** policy at the time of that request. Leave HTTP Capture off.

**Stop** if the host or policy is missing, if Siri answered by itself, or if Qwen returned a normal answer. An error on screen alone cannot establish that the rule worked. Check the active profile, mode, and competing modules before continuing.

Surge documents that a [request script](https://manual.nssurge.com/scripting/http-request.html) runs before normal [rule matching](https://manual.nssurge.com/rules/overview.html). The script can return a local response. A separate [domain rejection rule](https://manual.nssurge.com/rules/domain.html) is intended to block any remaining traffic to that host. Keep the rule intact. Adding `pre-matching` may block the connection before the script runs.

This protection depends on the active module and traffic passing through Surge in Rule-Based mode. Disabling the module also removes its rule. A stopped VPN, a changed host, or another device may allow ordinary Qwen traffic.

## 5. Trust only your test CA and check both entry points

**The CA can sign certificates beyond the single host in this profile.** Its trust applies across iOS. Never use a downloaded CA, someone else’s profile or private key, or a shared certificate.

1. In the test profile’s [Surge MITM settings](https://manual.nssurge.com/http/mitm.html), generate a new CA on this phone. Record its name and identifying details. Start installation from Surge.
2. Open **Settings → Profile Downloaded** or **General → VPN & Device Management**. [Inspect the profile](https://support.apple.com/en-us/102400) and install only the certificate you just generated. Cancel if it contains device management or other unexpected settings.
3. Open **Settings → General → About → Certificate Trust Settings** and [enable full trust](https://support.apple.com/en-us/102390) for that CA alone. Never share or export a profile containing its private key.
4. Enable MITM in the test profile and apply it. Check the **effective** settings after all profile and module changes.

| Setting | Required value |
| --- | --- |
| Decrypted hosts | Only `prod-yabuli.qianwen.com`. No wildcards, account hosts, image hosts, or model API hosts. |
| Client source | `127.0.0.1, ::1` only |
| Server certificate checks | `skip-server-cert-verify = false` |
| Script and parameters | Local `LocalRelay.js`, `Provider` set to `check`, empty `Key` |
| HTTP Capture | Off |

Use the [device checklist](DEVICE-TEST.md) to record the blocking test (A1) and the effective settings (A2). Then run these tests with the key still empty.

| Test | Expected behavior |
| --- | --- |
| A3. Start a new Siri conversation and repeat the tree prompt. | The exact message below appears. |
| A4. In the same Siri conversation ask “List one more.” | A recognized follow-up stops. If Siri starts a fresh request, you may see the check message again. That outcome leaves follow-up blocking unverified. |
| A5. In a blank test note, choose **Writing Tools → Compose** and enter “Write a good morning greeting.” | The same message as A3 appears. Discard the test note. |
| A6. After A3 passes, temporarily set `Provider` to `openai` with the key empty. Apply and repeat the tree prompt in a new conversation. | Expect `E01` with no model call. Immediately restore `check` with the key empty and apply. |

> LocalRelay 自检通过，未调用模型。

The message means “LocalRelay check passed. No model was called.” It confirms only that the script answered that particular request locally. Consider a live test only after A1, A2, A3 and A6 pass. Compose also requires A5. If you see a real answer or cannot establish the route, keep the key blank and [pause the test](#9-pause-or-remove-localrelay).

## 6. Configure one provider for an eligible test

Verify API billing separately from any chat subscription. The script has no monthly spending control. **Spend alerts alone do not stop requests.** Enforcement can lag and repeated requests can incur additional charges. Use a dedicated project, a low enforced limit, and a revocable key. If you cannot bound the cost, stay in check mode.

### OpenAI

1. Select the correct organization and inspect [credit grants](https://platform.openai.com/settings/organization/billing/credit-grants), expiry dates, paid funds, and automatic recharge. Paid usage may continue after a grant expires.
2. In the test project’s **Limits**, enable **Enforce a hard limit** for a small monthly amount you can afford. Apply a separate [key limit](https://developers.openai.com/api/docs/guides/spend-limits) if available.
3. Create a personal [project API key](https://platform.openai.com/api-keys) beginning with `sk-proj-`. Restrict it to creating Responses and access to `gpt-6-luna` where available. Keep administrator keys, service accounts, session cookies, and Codex credentials out of the module.

### Gemini

1. Check [developer benefits](https://me.developers.google.com/benefits), credit eligibility, and the billing account linked to the test project. Some [Prepay accounts](https://developers.google.com/profile/help/faq) need a positive prepaid balance to use promotional credits. The local check requires no payment.
2. Create a separate [AI Studio key](https://aistudio.google.com/api-keys) restricted to the Gemini API. LocalRelay recognizes common `AIza…` and `AQ.…` formats. Confirm the project can call `gemini-3.5-flash-lite`.
3. Set a low [project spend cap](https://aistudio.google.com/docs/billing#project-spend-caps) in [AI Studio Spend](https://aistudio.google.com/spend). Check the billing account’s auto-reload settings.

### Enter the values on the phone

In **Surge → Modules → LocalRelay → Parameters**, edit the two fields separately. Use lowercase provider names. Enter the key alone, without spaces, quotation marks, or a `Bearer` prefix. Save both fields and reapply the profile.

| Provider | Key | Model |
| --- | --- | --- |
| `check` | Empty | No provider call |
| `openai` | Dedicated OpenAI project key | `gpt-6-luna` |
| `gemini` | Dedicated Gemini API key | `gemini-3.5-flash-lite` |

**Surge saves module parameters and can display them again.** Avoid shared clipboards and third-party keyboards. Clear any copied secret. Keep screenshots, configuration exports, diagnostics, and request details private. [OpenAI](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety) and [Google](https://aistudio.google.com/docs/api-key) recommend keeping production secrets on a controlled backend. This experiment leaves a usable key on the phone.

## 7. Verify one live request

1. Record the test project’s current usage. In a new Siri conversation, ask Qwen to reply only with **“blue pine”** for OpenAI or **“golden kite”** for Gemini. Confirm only that request.
2. Look for the expected words and a corresponding call in [OpenAI Usage](https://platform.openai.com/usage) or [Google AI Studio](https://aistudio.google.com/). Reporting can lag. If the records do not line up, return to `check`, clear the key, and investigate before retrying. The Qwen label may remain visible. Icons, style, and the model’s name for itself cannot establish which service received the request.
3. If Compose also passed its local check, request a greeting with the same two words in a new blank note. Check usage again. Only the initial draft is supported. Skip follow-up suggestions and **Continue Conversation**, which uses an inactive placeholder URL.

To switch providers, stop sending prompts. Save `check` with an empty key and repeat the local check before entering the other provider’s key. Revoke any unused key at the provider. Repeat sections 4 and 5 after changing iOS, Surge, the module, or the profile. Reuse the verified test CA if it is still installed.

### Limits and privacy

- Each request accepts one text message of up to 4,000 UTF-16 code units. Some emoji count as two. The request body limit is 64 KiB. The output budget is 1,024 tokens, which may include reasoning. The answer appears when complete.
- The API timeout is 20 seconds, with a separate 24-second script timer. iOS may stop earlier. Each script run attempts at most one provider request. It never retries or switches services automatically. A system retry can start another run.
- Recognized attachments, images, visual queries, tool calls, and conversation history are rejected. The script cannot recognize every sensitive detail or distinguish a follow-up expressed as a fresh text prompt. It offers no web search, image generation, or custom API endpoint.
- The script sends the accepted text and fixed instructions without forwarding incoming credentials or cookies. It does not write conversation history. The OS, Surge, and providers may keep records. OpenAI’s `store: false` still allows some [safety logging](https://developers.openai.com/api/docs/guides/your-data). Check [Google’s data policy](https://aistudio.google.com/docs/usage-policies) as well. Request fields cannot prove which local app initiated traffic.

## 8. Troubleshoot with the key removed

Siri may display codes. Compose stops on errors to avoid inserting an error message into a document. Rejected inputs can stop without a code.

| Symptom | What to check |
| --- | --- |
| Module missing | Verify Surge iOS 6.1+, exact file extensions, and both files beside the active profile. Reload the profile. |
| No parameter editor | Open the local module’s details or edit menu. This build has no web panel. Keep the key empty if you cannot edit parameters. |
| A real answer during `check` | Stop. Confirm extension selection, Rule-Based mode, the effective host list, and the rejection test. If uncertain, disable Qwen and follow section 9. |
| Qwen unavailable or no result | Expected during the blocking test. With MITM on, check the CA identity and trust, script path, OS version, languages, and a fresh text request. Protocol changes may prevent matching. Keep TLS verification, the host restriction, and the reject rule intact. |
| `E01` | Check Surge version, lowercase provider, key type, and extra punctuation. The key must be empty in `check`. An unfamiliar key format may be unsupported. |
| `E02` | Network error or timeout. Check provider status, eligibility, and usage before retrying. A timed-out request may still be billed. |
| `E03` | HTTP 401 or 403. Check the project, key validity, model and API permissions, billing, and region. |
| `E04` | HTTP 429. Stop and check rate limits, spending limits, and remaining credits. |
| `E05` | Other non-200 response. Check model availability and provider status. Redirects are refused. |
| `E06` | The response may be truncated, unsupported, malformed, or flagged for secret-like content. Try a shorter public example after checking usage. Keep debug logging off. |

For troubleshooting, record only versions, provider name, error code, and test outcome. Follow [SECURITY.md](../SECURITY.md) for sensitive issues. Never send keys, prompts, request captures, configuration files, or certificates.

## 9. Pause or remove LocalRelay

**Suspected exposure or unexpected spend?** Stop typing, turn off Qwen, revoke the key in the provider console immediately, and review usage, payment methods, and automatic recharge. Clearing a field cannot invalidate an exposed key.

1. In **Settings → Apple Intelligence & Siri → Qwen**, turn off **Use Qwen** before disabling the module. This prevents an immediate return to the normal extension route.
2. Save `Provider = check` with an empty `Key`. Revoke unused keys. Review any test captures, exported copies, synced files, or clipboard contents you created.
3. Disable LocalRelay and MITM in the test profile and stop the test VPN. Turn off full trust for the dedicated CA under **Certificate Trust Settings**.
4. In **Settings → General → VPN & Device Management**, verify the certificate name and [remove only its test profile](https://support.apple.com/zh-cn/guide/iphone/iph6c493b19/27/ios/27). Leave other certificates, VPNs, and management profiles alone.
5. For full removal, delete the dedicated CA, test profile, and the two LocalRelay files from Surge’s configuration directory. Restore your original profile and outbound mode. Confirm the test CA is no longer trusted.
6. Re-enable Qwen with **Confirm Requests** on only if you want the original extension back.
