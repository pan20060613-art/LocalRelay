# LocalRelay

[简体中文](README.md) · [Installation and removal](docs/INSTALL.md) · [Device checklist](docs/DEVICE-TEST.md) · [Review notes](docs/REVIEW.md)

A local Surge script for a personal iPhone. It handles one text question sent through Siri’s Qwen extension or the first Compose request from Writing Tools. Check interception locally before choosing whether to send text to OpenAI or Gemini with your own API key.

**0.1.0-alpha · Experimental prerelease · Device validation pending**

Targets iPhone, iOS 27.3.x, Surge iOS 6.1+ and a configured Qwen extension. Offline simulations passed. Device routing, display, provider access and billing remain unverified.

> **Start with `Provider=check` and an empty `Key`.** Device use requires system-wide trust in a locally generated CA. Surge saves module parameters and can display the key again. If you cannot accept these risks, stick to offline tests. Keep credentials out of source files, repositories and reports.

## Getting started

1. Review the [file manifest](SHA256SUMS.txt) and [verification notes](docs/REVIEW.md). Run these commands in a complete, trusted source tree with Node.js 22 or 24. No npm install, phone, certificate or key is required.

   ```sh
   node tests/repository.cjs
   node tests/verify.cjs
   ```

2. Follow the [setup guide](docs/INSTALL.md) to prepare a separate local profile. Put only [LocalRelay.sgmodule](Surge/LocalRelay.sgmodule) and [LocalRelay.js](Surge/LocalRelay.js) beside that profile. Use Rule-Based mode and disable capture, sharing and sync.
3. Verify the domain rejection rule with MITM off. Verify the dedicated CA and effective scope before enabling decryption. Use a synthetic prompt. Expect **LocalRelay 自检通过，未调用模型。** If you get a real answer, stop prompting, disable the system Qwen extension first and follow the removal steps.
4. Record the [device checks](docs/DEVICE-TEST.md). Consider live tests only after A1, A2, A3 and A6 pass and eligibility and spending controls are confirmed. Compose also requires A5. Use one restricted, revocable key at a time.

## Modes

| `Provider` | Script behavior | Key |
| --- | --- | --- |
| `check` (default) | Return a fixed local message for accepted inputs | Empty |
| `openai` | Call `gpt-6-luna` through the OpenAI Responses API | Dedicated project key |
| `gemini` | Call `gemini-3.5-flash-lite` through the Gemini API | Dedicated Gemini API key |

Live mode sends the accepted text to the selected provider and can incur charges. Verify API credits separately from chat subscriptions. Check [OpenAI regions](https://help.openai.com/en/articles/7947663-chatgpt-and-openai-api-supported-countries-and-territories), [Gemini regions](https://aistudio.google.com/docs/available-regions) and [Gemini terms](https://aistudio.google.com/docs/terms) for your location and use case.

## Request path

```mermaid
flowchart TD
    I["Qwen request from Siri or Compose"] --> S["Surge in Rule-Based mode with scoped decryption"]
    S -->|"Matching path"| V{"Valid text and settings?"}
    S -.->|"Same host reaches normal routing"| X["Domain reject rule"]
    V -->|"No"| F["Abort or show a local error"]
    V -->|"check"| C["Fixed local message"]
    V -->|"openai"| O["OpenAI API"]
    V -->|"gemini"| G["Gemini API"]
    O --> R{"Valid response?"}
    G --> R
    R -->|"Yes"| T["Text returned to the original interface"]
    R -->|"No"| F
```

The diagram covers traffic handled by the active profile. Each script run makes at most one model request. Speech processing, sign-in, system retries and other connections are outside its control. Stopping Surge, changing modes or switching hosts can defeat interception.

Input is capped at 4,000 UTF-16 code units. The output budget is 1,024 tokens. Recognized follow-ups, attachments and unknown request structures are rejected. No cross-app privileges, image handling, tool execution, saved conversations or system model replacement. Sensitive text can still reach the provider.

## Resources and credits

- [Privacy](PRIVACY.md) · [Threat model](docs/THREAT-MODEL.md) · [Private security reports](SECURITY.md)
- [Changelog](CHANGELOG.md) · [Contributing and testing](CONTRIBUTING.md) · [MIT license](LICENSE)
- Adapted from [SirilLM/siri-llm at 0fd6af2](https://github.com/SirilLM/siri-llm/tree/0fd6af2cae7eabab5ed1506601be446c8afde7b0). Retains parts of the speech-prefix cleanup, identifier generation and event framing with the original copyright notice. Removes remote scripts, the management panel, third-party relays, media handling and stored sessions.

LocalRelay is an independent community project with no official affiliation with Apple, Alibaba, Surge, OpenAI or Google.
