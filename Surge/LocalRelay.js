/*
 * LocalRelay 0.1.0-alpha | Surge iOS 6.1+ | MIT
 * Based on SirilLM/siri-llm 0fd6af2cae7eabab5ed1506601be446c8afde7b0
 * Copyright (c) 2026 baby (Yu9191). See LICENSE.
 * Local single-turn fork. No downloaded code, storage, tools or analytics.
 * Install this readable file directly. Never paste provider keys into this file.
 */
(function () {
"use strict";

// Upstream speech cleanup and text-event framing, reduced to one turn.
// Session IDs identify local response events only. They are not security tokens.
const SIRI_MODEL_ID = "qwenapp-apple-tqa";
const randomHex = length => Array.from({ length }, () => Math.floor(Math.random() * 16).toString(16)).join("");
const NAMES = ["\u901a\u4e49\u5343\u95ee", "\u5343\u95ee", "Qwen"].join("|");
const WAKE = new RegExp(`^\\s*(?:${["\u563f", "hey", "hi"].join("|")})\\s*siri[,\uff0c\u3001\\s]*`, "i");

const ROUTE_VERB = new RegExp(
  `^(?:${["\u5e2e\u6211", "\u5e2e\u5fd9", "\u9ebb\u70e6", "\u8bf7", "\u66ff\u6211", "\u7ed9\u6211", "\u4f60"].join("|")})?(?:\u53bb|\u6765)?(?:${["\u95ee\u95ee", "\u95ee\u4e00\u4e0b", "\u95ee\u4e0b", "\u95ee", "\u8bf7\u6559", "\u8be2\u95ee", "\u544a\u8bc9", "\u8ba9", "\u53eb", "\u8bf7", "\u7528", "\u627e", "\u8ddf", "\u5bf9"].join("|")})\\s*(?:${NAMES})(?:\u5927\u6a21\u578b)?(?:\u4e00\u4e0b|\u4e0b|\u5427|\u5440|\u554a)?[,\uff0c\u3001:\uff1a\\s]*(?:\u5e2e\u6211|\u7ed9\u6211|\u66ff\u6211|\u6765|\u53bb)?\\s*`,
  "i",
);

const ROUTE_NAME = new RegExp(`^(?:${NAMES})(?:\u5927\u6a21\u578b)?(?:[,\uff0c\u3001:\uff1a]\\s*|(?:\u5e2e\u6211|\u5e2e\u5fd9|\u7ed9\u6211|\u66ff\u6211)\\s*[,\uff0c\u3001:\uff1a]?\\s*)`, "i");

function cleanSpeech(text) {
  const noWake = text.replace(WAKE, "").trimStart();
  const route = ROUTE_VERB.exec(noWake) ?? ROUTE_NAME.exec(noWake);
  return (route ? noWake.slice(route[0].length) : noWake).trim() || noWake.trim() || text.trim();
}
function splitText(text, size) {
  const chars = Array.from(text);
  const chunks = [];
  for (let i = 0; i < chars.length; i += size) chunks.push(chars.slice(i, i + size).join(""));
  return chunks;
}

const E = {
  sessionCreated: "session.created",
  responseCreated: "session.response.created",
  choiceAdded: "session.response.choices[].added",
  itemAdded: "session.response.choices[].items[].added",
  contentAdded: "session.response.choices[].items[].message.content[].added",
  delta: "session.response.choices[].items[].message.content[].text.value.delta",
  valueDone: "session.response.choices[].items[].message.content[].text.value.done",
  contentDone: "session.response.choices[].items[].message.content[].done",
  itemDone: "session.response.choices[].items[].done",
  choiceCompleted: "session.response.choices[].completed",
  choiceDone: "session.response.choices[].done",
  responseDone: "session.response.done",
};
const frame = (name, payload) => `event: ${name}\ndata: ${JSON.stringify({ [name]: payload, type: name })}\n\n`;

const randomUUID = () => `${randomHex(8)}-${randomHex(4)}-4${randomHex(3)}-${(8 + Math.floor(Math.random() * 4)).toString(16)}${randomHex(3)}-${randomHex(12)}`;

const text = (value, annotations = []) => ({ text: { annotations, value }, type: "text" });
const messageItem = content => ({ type: "message", message: { role: "assistant", content } });

const newSessionId = (uuid = randomUUID) => `sess_${uuid()}`;

function envelope({ now, uuid }) {
  const sessionId = newSessionId(uuid);
  const responseId = `resp_${uuid().replaceAll("-", "")}`;
  const choiceId = `choice_${uuid()}`;
  const createdAt = now();
  const created = () =>
    frame(E.sessionCreated, {
      expires_at: createdAt + 600,
      expires_after: { seconds: 600, anchor: "last_active_at" },
      last_active_at: createdAt,
      created_at: createdAt,
      id: sessionId,
      object: "session",
    });
  return {
    opening: () =>
      created() +
      frame(E.responseCreated, { notices: [], session_id: sessionId, created_at: createdAt, model: SIRI_MODEL_ID, id: responseId, choices: [], object: "session.response" }) +
      frame(E.choiceAdded, { index: 0, choice: { output: [], id: choiceId, continue_url: "https://localrelay.invalid/", status: "incomplete" } }),
    closing: (output, model) => {
      const completed = { output, moderation: [], id: choiceId, continue_url: "https://localrelay.invalid/", status: "completed" };
      return (
        frame(E.choiceCompleted, { index: 0, choice: completed }) +
        frame(E.choiceDone, { index: 0, choice: completed }) +
        frame(E.responseDone, { notices: [], session_id: sessionId, created_at: now(), model, id: responseId, choices: [completed], object: "session.response" })
      );
    },
  };
}

function result(answer, writing, source) {
  // Never include a request excerpt in the card title or any URL.
  const value = JSON.stringify(writing
    ? {body: answer, refinements: ["", "", ""]}
    : {content: answer, suggestions: ["", "", ""], summary: source});
  const shell = envelope({now: () => Math.floor(Date.now()/1000), uuid: randomUUID});
  const content = text(value);
  const item = messageItem([content]);
  const indexes = {item_index: 0, choice_index: 0, content_index: 0};
  const body = shell.opening()
    + frame(E.itemAdded, {choice_index: 0, item: messageItem([]), index: 0})
    + frame(E.contentAdded, {item_index: 0, choice_index: 0, index: 0, content: text("")})
    + splitText(value, 80).map(delta => frame(E.delta, {...indexes, delta})).join("")
    + frame(E.valueDone, {...indexes, value})
    + frame(E.contentDone, {...indexes, content})
    + frame(E.itemDone, {choice_index: 0, item, index: 0})
    + shell.closing([item], SIRI_MODEL_ID);
  return {response: {status: 200, headers: {
    "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store"
  }, body}};
}

function requireSafe(ok) { if (!ok) throw new Error("blocked"); }
function object(o) { return o !== null && typeof o === "object" && !Array.isArray(o); }
function fields(o, allowed) {
  requireSafe(object(o) && Object.keys(o).every(name => allowed.includes(name)));
}

// Check JSON property names before decoding. Duplicate keys otherwise silently
// replace earlier fields, which can hide a second input or attachment.
function parse(raw, max) {
  requireSafe(typeof raw === "string" && raw.length > 0 && raw.length <= max);
  const parsed = JSON.parse(raw);
  requireSafe(object(parsed));
  const stack = [];
  const token = /"(?:\\.|[^"\\])*"\s*:?|[{}\[\]]/g;
  let match;
  while ((match = token.exec(raw))) {
    const t = match[0];
    if (t === "{" || t === "[") {
      requireSafe(stack.length < 36);
      stack.push(new Set());
    } else if (t === "}" || t === "]") stack.pop();
    else if (t.endsWith(":")) {
      const name = JSON.parse(t.slice(0, -1));
      const names = stack[stack.length - 1];
      requireSafe(!names.has(name) && !["__proto__", "prototype", "constructor"].includes(name));
      names.add(name);
    }
  }
  return parsed;
}

function singleHeader(h, name) {
  const found = Object.keys(h).filter(k => k.toLowerCase() === name);
  if (!found.length) return "";
  requireSafe(found.length === 1 && typeof h[found[0]] === "string");
  return h[found[0]].trim();
}

function hasMediaOrHistory(o) {
  if (!o || typeof o !== "object") return false;
  for (const k of Object.keys(o)) {
    const val = o[k];
    const id = k.toLowerCase().replace(/[_-]/g, "");
    if (/^(?:previouschoiceid|previousresponseid|previousmessageid|previousitemid|conversationid|parentmessageid|sessionid|history|images?|imageurl|audio|video|files?|fileid|filedata|fileurl|attachments?|inlinedata|inputimage|inputaudio|inputfile|arguments|functioncall|toolcall|toolresult)$/.test(id)
        && val != null && val !== "" && !(Array.isArray(val) && !val.length)) return true;
    if (hasMediaOrHistory(val)) return true;
  }
  return false;
}

// Baseline: upstream test/siri-compose.test.mjs and test/helpers.mjs.
// Apple may declare tools; these are NOT invocations and are never forwarded.
function checkEnvelope(data, writing) {
  fields(data, ["configuration", "response_format", "input", "client_tools", "server_tools", "stream"]);
  requireSafe(data.stream === undefined || data.stream === true);
  const c = data.configuration;
  fields(c, ["response_configuration_group_id", "query", "template_variables", "template_variable_definition_overrides"]);
  requireSafe(c.response_configuration_group_id === (writing ? "compose_none" : "siri.multimodal.noRTI"));
  for (const arr of [c.template_variables, c.template_variable_definition_overrides])
    requireSafe(arr === undefined || (Array.isArray(arr) && !arr.length));
  if (c.query !== undefined) {
    fields(c.query, ["locale", "platform", "os_major_version"]);
    const {locale, platform, os_major_version: major} = c.query;
    requireSafe((major === undefined || major === 27) && (platform === undefined || platform === "iOS"));
    requireSafe(locale === undefined || (typeof locale === "string" && /^[A-Za-z0-9_-]{2,32}$/.test(locale)));
  }
  const fmt = data.response_format;
  fields(fmt, ["type", "json_schema"]);
  requireSafe(fmt.type === undefined || fmt.type === "json_schema");
  const spec = fmt.json_schema;
  fields(spec, ["name", "strict", "schema", "content_property"]);
  requireSafe(spec.content_property === (writing ? "body" : "content"));
  requireSafe(spec.name === undefined || spec.name === "response");
  requireSafe(spec.strict === undefined || spec.strict === true);
  if (spec.schema !== undefined) {
    const schema = spec.schema;
    fields(schema, ["type", "properties", "required", "additionalProperties"]);
    const allowed = writing ? ["body", "refinements"] :
      ["content", "summary", "suggestions", "isRequestingUserInput"];
    fields(schema.properties, allowed);
    requireSafe(schema.type === "object" && schema.properties[spec.content_property]?.type === "string");
    requireSafe(schema.additionalProperties === undefined || schema.additionalProperties === false);
    requireSafe(schema.required === undefined || (Array.isArray(schema.required) &&
      schema.required.every(k => allowed.includes(k) && object(schema.properties[k]))));
  }
  for (const list of [data.client_tools, data.server_tools])
    requireSafe(list === undefined || (Array.isArray(list) && list.length <= 16));
  for (const tool of data.client_tools || []) {
    fields(tool, ["type", "function"]);
    requireSafe(tool.type === "function");
    fields(tool.function, ["name", "strict", "parameters", "description"]);
    requireSafe(["RequestUserInfoTool", "call_emergency_services"].includes(tool.function.name));
    requireSafe(tool.function.strict === undefined || tool.function.strict === true);
    requireSafe(tool.function.parameters === undefined || object(tool.function.parameters));
    requireSafe(tool.function.description === undefined || typeof tool.function.description === "string");
  }
  for (const tool of data.server_tools || []) {
    fields(tool, ["type"]);
    requireSafe(["image_generator", "file_generator", "browser", "web_browser", "web_search"].includes(tool.type));
  }
}

function readMessage(req) {
  requireSafe(req.method === "POST" && typeof req.url === "string" &&
    /^https:\/\/prod-yabuli\.qianwen\.com(?::443)?\/v1\/sessions\/responses$/.test(req.url));
  requireSafe(object(req.headers));
  const host = singleHeader(req.headers, "host");
  requireSafe(!host || /^prod-yabuli\.qianwen\.com(?::443)?$/i.test(host));
  const agent = singleHeader(req.headers, "user-agent");
  const mime = singleHeader(req.headers, "content-type");
  requireSafe(/^application\/json(?:[ \t]*;[ \t]*charset[ \t]*=[ \t]*(?:"utf-8"|utf-8))?$/i.test(mime));
  requireSafe(/^(Siri|WritingTools) \(iPhone - Version 27\.3(?:\.\d+)?\)$/i.test(agent));
  const writing = /^WritingTools /i.test(agent);
  const data = parse(req.body, 65536);
  requireSafe(!hasMediaOrHistory(data));
  checkEnvelope(data, writing);
  requireSafe(Array.isArray(data.input) && data.input.length === 1);
  const entry = data.input[0];
  fields(entry, ["type", "message"]);
  requireSafe(entry.type === "message");
  const m = entry.message;
  fields(m, ["role", "content"]);
  requireSafe(m.role === "user");
  let s = m.content;
  if (Array.isArray(s)) {
    requireSafe(s.length === 1);
    fields(s[0], ["type", "text"]);
    requireSafe(s[0].type === "text");
    s = s[0].text;
  }
  requireSafe(typeof s === "string" && s.length <= 4000 && s.trim() !== "");
  safeText(s);
  return {writing, prompt: writing ? s.trim() : cleanSpeech(s)};
}

// Best-effort guards for accidentally pasted credentials. Not a PII detector.
function safeText(s) {
  requireSafe(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]|data\s*:[^,\r\n]{0,90};base64,|-----BEGIN [^-\n]*PRIVATE KEY-----|(?:sk-|AIza|AQ\.)[A-Za-z0-9._-]{16,}|\bBearer\s+\S{8,}|[A-Za-z0-9+/]{512}/i.test(s));
}

function config(arg) {
  const v = String($environment["surge-version"] || "").match(/^(\d+)\.(\d+)(?:\.|$)/);
  requireSafe(/^ios$/i.test($environment.system) && v && (+v[1] > 6 || (+v[1] === 6 && +v[2] >= 1)));
  requireSafe(typeof arg === "string" && arg.length <= 1100 && !/[\r\n]/.test(arg));
  // Accept the actual module format and Surge's unquoted representation.
  const parts = /^Provider="(check|openai|gemini)"&Key="([A-Za-z0-9._-]{0,1024})"$/.exec(arg)
    || /^Provider=(check|openai|gemini)&Key=([A-Za-z0-9._-]{0,1024})$/.exec(arg);
  requireSafe(parts);
  const [, provider, key] = parts;
  if (provider === "check") requireSafe(!key);
  else if (provider === "openai") requireSafe(/^sk-proj-[A-Za-z0-9_-]{24,}$/.test(key));
  else requireSafe(/^(?:AIza[A-Za-z0-9_-]{35}|AQ\.[A-Za-z0-9._-]{24,})$/.test(key));
  return {provider, key};
}

// Only send the content and our own fixed instructions. Headers, identifiers,
// cookies and tool declarations from the incoming request are never copied.
function optionsFor(cfg, input) {
  const instructions = input.writing
    ? "Return only the finished writing requested. Match the user's language unless specified. Plain text only. Do not claim to use tools."
    : "Answer directly and concisely in the user's language. Plain text only. You cannot browse, access personal data or perform device actions. Say when current facts cannot be verified.";
  const request = {timeout: 20, insecure: false, "auto-redirect": false, "auto-cookie": false,
    headers: {"Content-Type": "application/json", "Accept": "application/json"}};
  if (cfg.provider === "openai") {
    request.url = "https://api.openai.com/v1/responses";
    request.headers.Authorization = "Bearer " + cfg.key;
    request.body = JSON.stringify({
      model: "gpt-6-luna", store: false, stream: false, max_output_tokens: 1024,
      reasoning: {effort: "low"}, instructions,
      input: [{role: "user", content: [{type: "input_text", text: input.prompt}]}]
    });
  } else {
    requireSafe(cfg.provider === "gemini");
    request.url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";
    request.headers["x-goog-api-key"] = cfg.key;
    request.body = JSON.stringify({
      systemInstruction: {parts: [{text: instructions}]},
      contents: [{role: "user", parts: [{text: input.prompt}]}],
      generationConfig: {maxOutputTokens: 1024, candidateCount: 1}
    });
  }
  return request;
}

function answerFor(cfg, response) {
  const body = parse(response, 131072);
  requireSafe(!body.error);
  let parts;
  if (cfg.provider === "openai") {
    requireSafe(body.status === "completed" && Array.isArray(body.output));
    const items = body.output.filter(x => x.type !== "reasoning");
    const item = items[0];
    requireSafe(items.length === 1 && item.type === "message" && item.role === "assistant"
      && (item.status === undefined || item.status === "completed") && Array.isArray(item.content));
    parts = item.content.map(p => {
      requireSafe(p.type === "output_text" && typeof p.text === "string");
      return p.text;
    });
  } else {
    requireSafe(!body.promptFeedback?.blockReason && Array.isArray(body.candidates) && body.candidates.length === 1);
    const {finishReason, content} = body.candidates[0];
    requireSafe(finishReason === "STOP" && content.role === "model" && Array.isArray(content.parts));
    parts = content.parts.filter(p => p.thought !== true).map(p => {
      fields(p, ["text", "thought", "thoughtSignature"]);
      requireSafe(typeof p.text === "string" && !p.thought);
      return p.text;
    });
  }
  const answer = parts.join("").trim();
  requireSafe(answer.length > 0 && answer.length <= 8000 && !answer.includes(cfg.key));
  safeText(answer);
  return answer;
}

// An empty completion would pass the original request through to Qwen.
// Only two exits exist: a synthetic local response, or an explicit abort.
let finished = false;
function finish(payload) {
  if (finished) return;
  finished = true;
  $done(payload && payload.response ? payload : {abort: true});
}

let writing = false;
function fail(code) {
  if (finished) return;
  if (writing) return finish(null); // Never insert an error message in a document.
  try {
    finish(result("LocalRelay " + code + " \u00b7 \u8bf7\u6c42\u5df2\u505c\u6b62\u3002", false, "LocalRelay"));
  } catch (_) { finish(null); }
}

function run() {
  let input;
  try { input = readMessage($request); } catch (_) { return finish(null); }
  writing = input.writing;
  let cfg;
  try { cfg = config($argument); } catch (_) { return fail("E01"); }
  if (cfg.provider === "check") {
    return finish(result("LocalRelay \u81ea\u68c0\u901a\u8fc7\uff0c\u672a\u8c03\u7528\u6a21\u578b\u3002", writing, "LocalRelay"));
  }
  const opts = optionsFor(cfg, input);
  setTimeout(() => fail("E02"), 24000);
  $httpClient.post(opts, (err, res, data) => {
    if (finished) return;
    try {
      if (err || !res) return fail("E02");
      if (res.status === 401 || res.status === 403) return fail("E03");
      if (res.status === 429) return fail("E04");
      if (res.status !== 200) return fail("E05");
      const answer = answerFor(cfg, data);
      const label = cfg.provider === "openai" ? "GPT" : "Gemini";
      finish(result(answer, writing, label));
    } catch (_) { fail("E06"); }
  });
}
try { run(); } catch (_) { finish(null); }
})();
