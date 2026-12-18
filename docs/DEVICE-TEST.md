# LocalRelay 0.1.0-alpha · iPhone test checklist

[Setup guide](INSTALL.md) · [简体中文](DEVICE-TEST.zh-CN.md)

**Every test is pending.** The device owner runs these checks on their own iPhone. This sheet contains no device test results. In a local copy, replace “Pending” with “Pass”, “Fail”, “Inconclusive” for insufficient evidence, or “Not run” for a skipped test.

## Before you start

- Target an iPhone running iOS 27.3 or 27.3.x with Surge iOS 6.1 or later. Test only where each service permits your device, account, region and use case. Skip steps if you cannot accept system root trust, keeping a key on the device or third-party text processing. Respect regional, certificate and device management restrictions.
- Follow the setup guide. Use a separate trusted local profile with sync off. Place `LocalRelay.js` and `LocalRelay.sgmodule` beside that profile. Note your original profile and mode. Enable only this module, use Rule-Based mode, and disable sharing, remote control, HTTP Capture and debug logging. Keep confirmation enabled for each submission to the system Qwen extension.
- Use only the synthetic prompts below, fresh sessions and blank disposable notes. Avoid photos, contacts, personal documents and clipboard content. System speech, sign-in and other services may still use the network in `check` mode. View only recent domains and policies on the device. Leave request details closed.

**Stop immediately** if you see an unexpected live answer, uncertain routing, an unexpected model call, duplicate charges or a certificate issue. Stop entering text, turn off the system Qwen extension first and follow R1–R2. Do not widen decryption, disable certificate verification or keep retrying.

## A · Tests without a key

Set `Provider=check` and clear `Key` in the Surge module. Save and apply. Start with MITM off and both Surge and the module running.

| ID | Action | Pass condition | Result |
|---|---|---|---|
| A1 | Start a new Siri session. Explicitly select the Qwen extension and ask “Ask Qwen to list three types of trees.” | No live answer from the extension. A matching recent entry for `prod-yabuli.qianwen.com` shows `REJECT`. Silence alone is inconclusive. | Pending |
| A2 | After A1 passes, enable the dedicated local CA and MITM per the setup guide. | Only the host above is decrypted, sources are limited to `127.0.0.1, ::1`, and `skip-server-cert-verify=false`. No external CA was imported. | Pending |
| A3 | Start a new Siri session and repeat the A1 prompt. | Exact message “LocalRelay 自检通过，未调用模型。” with no observed model call. The message means the local check passed without calling a model. | Pending |
| A4 | In the A3 session, ask once more, “List one more.” | A confirmed follow-up with a session identifier should stop. If the check message reappears or you cannot rule out a fresh session, mark inconclusive. | Pending |
| A5 | In a blank note, open Writing Tools → Compose. Enter “Write a good morning greeting.” | Same check message as A3. Discard the temporary note. | Pending |
| A6 | Only after A3 passes, set `Provider=openai` with an empty `Key`. Apply and use the A1 prompt in a new session. | Siri shows `E01` with no observed model call. Immediately restore and apply `check` with an empty key. | Pending |
| A7 | Optional. Keep `check` with no key. Turn off cellular data and Wi-Fi, confirm the device is offline and try A1 once. | If the request reaches the script, only the check message should appear. If Siri is unavailable offline, mark inconclusive. End the session and cancel pending submissions before reconnecting. | Pending |

## B and C · Optional live tests that may incur charges

Consider live tests only after A1, A2, A3 and A6 pass. Compose also requires A5. After reconnecting, switching providers or changing setup, return to `check` with no key and verify the relevant entry point. Stay in no-key mode if you cannot confirm blocking and the local check.

Test only services you are eligible to use. First check model access, available balance, spending limits and baseline usage in the dedicated project. Skip live tests if costs cannot be controlled. Enter one dedicated, restricted, revocable key at a time in the local module parameters. Submit at most once per row. Verify each result before continuing. The system may initiate additional requests and usage figures can lag. **Do not retry to confirm a result.**

| ID | Provider and entry point | Synthetic prompt | Result |
|---|---|---|---|
| B1 | `openai`, new Siri session | Ask Qwen to reply only with “blue pine”. | Pending |
| B2 | `openai`, first Compose in a blank note | Write a greeting that includes “blue pine”. | Pending |
| C1 | `gemini`, new Siri session | Ask Qwen to reply only with “golden kite”. | Pending |
| C2 | `gemini`, first Compose in a blank note | Write a greeting that includes “golden kite”. | Pending |

**Evaluate each row separately.** Expect a matching answer and a corresponding usage change in the selected project, with no observed call to the other provider, duplicate request or native fallback. Icons and model self-identification are insufficient. If usage has not updated, clear the key, restore `check` and wait to verify. Before switching providers, also clear the previous key, save, apply and repeat the local check.

## F · Record naturally occurring errors only

Do not send invalid keys on purpose, induce a timeout or generate extra traffic. Record only the affected entry point and mark unobserved cases “Not run”. Check usage even after a failure or timeout.

| ID | Observed scenario | Pass condition | Result |
|---|---|---|---|
| F1 | Provider rejects a key or permission | For 401/403, Siri shows `E03`. Other non-200 responses may produce `E04` or `E05`. Compose stops without inserting an error. No observed retries or provider changes. | Pending |
| F2 | A live request loses connectivity or times out | Siri shows `E02`. Compose stops. No duplicate submission. Mark inconclusive if the system stops first without a visible code. | Pending |

## R · Safe shutdown

| ID | Action and pass condition | Result |
|---|---|---|
| R1 | Stop prompting. Turn off the Qwen extension in system settings first. Restore `check` with an empty key, save and apply. Review usage and revoke dedicated test keys. | Pending |
| R2 | Confirm the extension is off before disabling the module, test MITM and Surge test connection. Check switch states only. **Send no test requests with the proxy off.** Remove trust for the dedicated test CA, remove only test-specific certificates and profiles, then restore the original profile and mode. | Pending |

## Local result summary

No upload is required. To share feedback voluntarily, manually fill in only these fields. Omit keys and fragments, account details, device IDs, certificates, configurations, screenshots, captures, logs, raw requests and answers.

```text
LocalRelay 0.1.0-alpha
iOS version ____    Surge version ____
Passed IDs ____     Failed IDs ____
Inconclusive IDs ____    Not run IDs ____
Fault ID / entry point / Provider / error code or none ____
Usage matched expectations (OpenAI / Gemini) yes, no, unknown or not run ____
Key cleared and shutdown complete yes, no or not applicable ____
```
