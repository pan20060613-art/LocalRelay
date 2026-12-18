![LocalRelay · GPT and Gemini for Siri and Writing Tools](assets/cover.jpg)

[**Download v0.1.0-alpha**](https://github.com/pan20060613-art/LocalRelay/releases/tag/v0.1.0-alpha) · [Install and remove](docs/INSTALL.md) · [Device checklist](docs/DEVICE-TEST.md) · [简体中文](README.md)

**LocalRelay** lets you choose GPT or Gemini for one Siri question or a first draft in Apple Writing Tools. The module runs in Surge on your iPhone. It handles selected text requests to the Qwen extension and uses your own key for the model API.

**Experimental prerelease · Device validation pending**　[Offline tests](https://github.com/pan20060613-art/LocalRelay/actions/workflows/verify.yml) passed. Device routing, display, model access and billing remain unverified.

Targets iPhone, iOS 27.3.x, Surge iOS 6.1+ and a configured Qwen extension.

> [!IMPORTANT]
> **Start with `Provider=check` and an empty `Key`.** Device testing requires system-wide trust in a locally generated root certificate. Surge saves module settings and can display the key again. If you cannot accept these risks, stick to offline tests on your computer.

## What can I use it for?

| Entry point | Supported request | Limits |
| --- | --- | --- |
| Siri | One text question in a new conversation | No saved history, follow-ups or cross-app actions |
| Writing Tools | A first draft in Compose | No follow-up revisions, proofreading or summaries |
| Local check | A fixed message for accepted requests | No model call from the script. Speech processing and sign-in may still use the network. |

The Apple Intelligence system model stays in place. LocalRelay cannot run tools or process photos and files. Each request accepts one text message of up to 4,000 UTF-16 code units. The output budget is 1,024 tokens.

## Try the first check without an API key

1. Read the [setup guide](docs/INSTALL.md). Create a separate local profile, select Rule-Based mode and disable capture, sharing and sync. Place only [LocalRelay.sgmodule](Surge/LocalRelay.sgmodule) and [LocalRelay.js](Surge/LocalRelay.js) beside the active profile.
2. Keep the key empty. Verify the domain rejection rule with MITM off. Check the dedicated certificate, decryption scope and allowed sources as described in the guide. Enable MITM, start a new Siri conversation and explicitly select the Qwen extension.
3. Use a synthetic prompt such as “Ask Qwen to list three kinds of trees.” Expect this exact message.

   **LocalRelay 自检通过，未调用模型。**

   It means the local check passed without a model call. If Siri lists trees or you cannot confirm the route, stop prompting, disable the system Qwen extension first and follow the removal guide.

The message only confirms that the script answered that particular request locally. Record the [device checks](docs/DEVICE-TEST.md). Consider live tests only after A1, A2, A3 and A6 pass. Compose also requires A5.

## Choose a model

| `Provider` | Script behavior | `Key` |
| --- | --- | --- |
| `check` (default) | Return a local test message | Leave empty |
| `openai` | Call `gpt-6-luna` through the OpenAI Responses API | Dedicated project key |
| `gemini` | Call `gemini-3.5-flash-lite` through the Gemini API | Dedicated Gemini API key |

**Live mode sends the accepted text to the selected provider and can incur charges.** Plain text can contain sensitive information. Use one restricted, revocable key at a time. Verify API credits, model access and spending limits first. Keep credentials out of source files, repositories and reports.

Your phone’s market of purchase and chat subscriptions do not establish API eligibility. Check [OpenAI regions](https://help.openai.com/en/articles/7947663-chatgpt-and-openai-api-supported-countries-and-territories), [Gemini regions](https://aistudio.google.com/docs/available-regions) and [Gemini terms](https://aistudio.google.com/docs/terms) for your location, account and use case. Skip live testing if you are ineligible.

<details>
<summary><strong>Request flow and scope of interception</strong></summary>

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

Each script run makes at most one model request. Recognized follow-ups, attachments and unknown structures are rejected. System retries and other connections are outside the script’s control. Stopping Surge, switching modes or a change in the target host can defeat interception.

</details>

<details>
<summary><strong>Verify offline on your computer</strong></summary>

Review the [file manifest](SHA256SUMS.txt) and [verification notes](docs/REVIEW.md). Run the following commands in a complete, trusted source tree using Node.js 22 or 24. No dependencies, phone or API key required.

```sh
node tests/repository.cjs
node tests/verify.cjs
```

</details>

## Security and credits

[Privacy](PRIVACY.md) · [Threat model](docs/THREAT-MODEL.md) · [Private vulnerability reporting](SECURITY.md) · [Review notes](docs/REVIEW.md)

[Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Project icon](assets/logo.png) · [MIT license](LICENSE)

Adapted from [SirilLM/siri-llm at 0fd6af2](https://github.com/SirilLM/siri-llm/tree/0fd6af2cae7eabab5ed1506601be446c8afde7b0). Retains parts of the speech-prefix cleanup, identifier generation and event framing with the original copyright notice. Removes remote scripts, the management panel, third-party relays, media handling and stored sessions.

LocalRelay is an independent community project with no official affiliation with Apple, Alibaba, Surge, OpenAI or Google.
