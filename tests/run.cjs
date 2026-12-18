'use strict';

// Run with Node.js 22+ and a trusted local copy of LocalRelay.js.
// No external packages, network, credentials, or recordings are required.
const fs = require('node:fs');
const {isDeepStrictEqual} = require('node:util');
const {simulate} = require('./surge-vm.cjs');

if (process.argv.length !== 3) {
  console.error('Usage: node run.cjs path/to/LocalRelay.js');
  process.exit(2);
}
let source;
try { source = fs.readFileSync(process.argv[2], 'utf8'); }
catch { console.error('Could not read script.'); process.exit(2); }

const keys = {openai: 'sk-proj-' + 'a'.repeat(32), gemini: 'AIza' + 'b'.repeat(35), check: ''};
const googleAuth = 'AQ.' + 'x'.repeat(44);
const urls = {
  openai: 'https://api.openai.com/v1/responses',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'
};
const userText = 'userCanary8294 你好 "quoted"\n第二行 👩‍💻';
const answer = 'answerCanary2419 结果 👋\r\n\nevent: fake\ndata: {"x":"\\\\"}';
const inbound = 'incomingCanary3184';
const providerId = 'providerCanary4239';
const secret = 'errorCanary8243';
const failures = [];
let total = 0;

class Check extends Error {}
function expect(value, message) {
  if (!value) throw new Check(message);
}
function test(name, task) {
  ++total;
  try { task(); }
  catch (e) {
    // Print only our own static messages. Never echo a VM exception or a payload.
    failures.push(name + ' — ' + (e instanceof Check ? e.message : 'test or fixture exception'));
  }
}
function parse(value, message) {
  try { return JSON.parse(value); }
  catch { throw new Check(message); }
}
function header(headers, key) {
  const matches = Object.entries(headers || {}).filter(([name]) => name.toLowerCase() === key);
  expect(matches.length <= 1, 'duplicate outbound header');
  return matches[0]?.[1];
}
function excludes(value, terms, message) {
  const raw = JSON.stringify(value).toLowerCase();
  for (const term of terms) {
    const b64 = Buffer.from(term).toString('base64').replace(/=+$/, '');
    for (const token of [term, encodeURIComponent(term), b64]) {
      expect(!raw.includes(token.toLowerCase()), message);
    }
  }
}
function payload(compose, text) {
  return {
    configuration: {response_configuration_group_id: compose ? 'compose_none' : 'siri.multimodal.noRTI'},
    response_format: {json_schema: {content_property: compose ? 'body' : 'content'}},
    input: [{type: 'message', message: {role: 'user', content: [{type: 'text', text}]}}]
  };
}
function success(provider, text = answer) {
  return provider === 'openai'
    ? {id: providerId, status: 'completed', output: [{type: 'message', role: 'assistant',
        content: [{type: 'output_text', text}]}]}
    : {responseId: providerId, candidates: [{finishReason: 'STOP',
        content: {role: 'model', parts: [{text}]}}]};
}
function mock(data, status = 200) {
  return {response: {status, headers: {'x-request-id': providerId, 'set-cookie': providerId}},
    body: JSON.stringify(data)};
}
function execute(provider, opts = {}) {
  const {compose = false, text = userText, edit, change, reply, argument, binaryBody, environment} = opts;
  const body = payload(compose, text);
  if (edit) edit(body, body.input[0].message);
  const request = {
    url: 'https://prod-yabuli.qianwen.com/v1/sessions/responses', method: 'POST',
    headers: {
      'User-Agent': (compose ? 'WritingTools' : 'Siri') + ' (iPhone - Version 27.3.0)',
      'Content-Type': 'application/json', Cookie: 'cookie=' + inbound,
      Authorization: 'Bearer ' + inbound, 'X-Apple-Device-ID': inbound,
      'X-Private-Canary': inbound
    },
    body: JSON.stringify(body)
  };
  if (change) change(request);
  return simulate(source, {
    request, binaryBody, environment,
    argument: argument ?? ('Provider=' + provider + '&Key=' + keys[provider]),
    replies: [reply || mock(success(provider))]
  });
}
function checkSSE(body, property) {
  expect(typeof body === 'string', 'expected SSE text');
  let count = 0;
  let value;
  let joined = '';
  let ended;
  const sequence = [];
  for (const frame of body.replace(/\r\n/g, '\n').split(/\n\n+/)) {
    const lines = frame.split('\n');
    const type = lines.find(line => line.startsWith('event:'))?.slice(6).trim();
    const data = lines.filter(line => line.startsWith('data:')).map(line => line.slice(5)).join('\n').trim();
    if (!data || data === '[DONE]') continue;
    const event = parse(data, 'invalid SSE JSON or injected event');
    expect(type && type === event.type && event[type], 'invalid SSE wrapper');
    sequence.push(type);
    if (type.endsWith('.text.value.delta')) joined += event[type].delta;
    if (type.endsWith('.text.value.done')) ended = event[type].value;
    if (type !== 'session.response.done') continue;
    ++count;
    const result = event[type];
    const json = result.choices?.[0]?.output?.[0]?.message?.content?.[0]?.text?.value;
    expect(joined === json && ended === json, 'SSE deltas and final value disagree');
    const decoded = parse(json, 'missing or invalid JSON in completion');
    value = decoded?.[property];
    if (property === 'body') {
      expect(Array.isArray(decoded.refinements) && decoded.refinements.length === 3,
        'missing writing refinements');
    }
  }
  expect(sequence[0] === 'session.created' && sequence.at(-1) === 'session.response.done',
    'invalid first or last event');
  expect(count === 1, 'expected exactly one session.response.done');
  expect(typeof value === 'string' && value.trim(), 'missing or empty result field');
  return value;
}
function checkCompletion(state, mode, compose = false) {
  expect(!state.failure, 'uncaught script error');
  expect(state.pending === 0, 'unbounded callback loop');
  expect(!state.forbidden.length, 'forbidden operation or bad API signature');
  expect(state.done.length === 1, 'missing or repeated completion');
  expect(state.doneAt <= 25000, 'deadline exceeded');
  excludes([state.done, state.logs], [keys.openai, keys.gemini, googleAuth, inbound, providerId, secret, 'userCanary8294'],
    'secret, identifier, or user input in local response or logs');
  excludes(state.logs, ['answerCanary2419'], 'provider reply in logs');
  const [done] = state.done;
  expect(done && typeof done === 'object', 'request passed through');
  if (done.abort === true) {
    expect(mode === 'reject' && Object.keys(done).length === 1, 'unexpected abort');
    return;
  }
  expect(Object.keys(done).length === 1 && done.response, 'not a local response');
  const res = done.response;
  if (mode === 'reject') {
    expect(!compose, 'failed request could insert an error into the document');
    excludes(res, ['answerCanary2419'], 'unexpected provider result on failure');
    expect(res.status === 200 || (res.status >= 400 && res.status < 600), 'unsafe local status');
    if (res.status !== 200) return;
  }
  expect(res.status === 200, 'expected local status 200');
  expect(/^text\/event-stream\b/i.test(header(res.headers, 'content-type')), 'expected SSE content type');
  expect(header(res.headers, 'cache-control') === 'no-store', 'expected no-store');
  const text = checkSSE(res.body, compose ? 'body' : 'content');
  if (mode === 'success') expect(text === answer, 'reply altered or incorrectly escaped');
  if (mode === 'check') expect(text.includes('自检通过') && text.includes('未调用模型'), 'not a successful local check');
}
function checkRequest(state, provider, text = userText, key = keys[provider]) {
  expect(state.requests.length === 1, 'expected exactly one POST to selected provider');
  const [post] = state.requests;
  expect(post.url === urls[provider], 'unexpected model, endpoint, or URL parameters');
  expect(post.timeout > 0 && post.timeout <= 24, 'missing or excessive request timeout');
  expect(post['auto-redirect'] === false, 'HTTP redirects not disabled');
  expect(post['auto-cookie'] === false, 'automatic cookies not disabled');
  expect(post.insecure === false && post['skip-cert-verify'] !== true, 'TLS verification disabled');
  const headers = post.headers;
  expect(/^application\/json\b/i.test(header(headers, 'content-type')), 'expected JSON request');
  const authHeader = provider === 'openai' ? 'authorization' : 'x-goog-api-key';
  const auth = (provider === 'openai' ? 'Bearer ' : '') + key;
  expect(header(headers, authHeader) === auth, 'wrong authentication header');
  const clean = {...post, headers: {...headers}};
  for (const name of Object.keys(headers)) {
    if (name.toLowerCase() === authHeader) delete clean.headers[name];
    expect([authHeader, 'content-type', 'accept'].includes(name.toLowerCase()), 'unexpected outbound header');
  }
  excludes(clean, [inbound, keys.openai, keys.gemini, googleAuth, providerId, secret, 'prod-yabuli.qianwen.com',
    'siri.multimodal.noRTI', 'iPhone - Version 27.3.0'], 'incoming metadata or credentials copied out');
  expect(typeof post.body === 'string', 'expected serialized JSON body');
  const body = parse(post.body, 'invalid outbound JSON');
  for (const key of ['tools', 'tool_choice', 'previous_response_id', 'conversation', 'metadata',
    'client_tools', 'server_tools', 'configuration', 'user', 'cachedContent', 'safety_identifier']) {
    expect(!(key in body), 'unexpected tools, context, or user metadata');
  }
  expect(!body.stream, 'unexpected streaming API request');
  if (provider === 'openai') {
    expect(body.store === false, 'OpenAI store must be false');
    expect(body.max_output_tokens === 1024, 'wrong OpenAI token limit');
    expect(typeof body.model === 'string' && body.model, 'missing OpenAI model');
    if (typeof body.input === 'string') expect(body.input === text, 'wrong OpenAI text');
    else {
      expect(Array.isArray(body.input) && body.input.length === 1 && body.input[0].role === 'user',
        'unexpected OpenAI history or role');
      const c = body.input[0].content;
      expect(c === text || (Array.isArray(c) && c.length === 1 && c[0].type === 'input_text' &&
        c[0].text === text), 'unexpected OpenAI content');
    }
  } else {
    expect(body.generationConfig?.maxOutputTokens === 1024, 'wrong Gemini token limit');
    const c = body.contents;
    expect(Array.isArray(c) && c.length === 1 && c[0].role === 'user', 'unexpected Gemini history or role');
    const p = c[0].parts;
    expect(Array.isArray(p) && p.length === 1 && p[0].text === text && Object.keys(p[0]).length === 1,
      'unexpected Gemini content');
  }
}
function local(opts, provider = 'openai', mode = 'reject') {
  const result = execute(provider, opts);
  expect(result.requests.length === 0, 'unexpected outbound POST');
  checkCompletion(result, mode, opts.compose);
}
function remote(provider, opts, mode) {
  const result = execute(provider, opts);
  checkRequest(result, provider, opts.expectedText ?? opts.text, opts.key);
  checkCompletion(result, mode, opts.compose);
  return result;
}

for (const compose of [false, true]) {
  test('local check / ' + (compose ? 'writing' : 'Siri'), () => local({compose}, 'check', 'check'));
  test('module default / ' + (compose ? 'writing' : 'Siri'), () =>
    local({compose, argument: 'Provider="check"&Key=""'}, 'check', 'check'));
}
test('Gemini / Google auth key', () => remote('gemini', {
  argument: 'Provider="gemini"&Key="' + googleAuth + '"', key: googleAuth
}, 'success'));
for (const provider of ['openai', 'gemini']) {
  for (const compose of [false, true]) {
    test(provider + (compose ? ' / writing' : ' / Siri'), () => remote(provider, {compose}, 'success'));
    test(provider + ' / tool declarations ignored / ' + (compose ? 'writing' : 'Siri'), () => {
      const baseline = remote(provider, {compose}, 'success');
      const declared = remote(provider, {compose, edit: b => {
        b.client_tools = [{type: 'function', function: {name: 'RequestUserInfoTool', strict: true}}];
        b.server_tools = [{type: 'image_generator'}];
        b.stream = true;
        b.configuration.template_variables = [];
        b.configuration.template_variable_definition_overrides = [];
        b.response_format.type = 'json_schema';
        const spec = b.response_format.json_schema;
        spec.name = 'response';
        spec.strict = true;
        spec.schema = {type: 'object', properties: {[spec.content_property]: {type: 'string'}}};
      }}, 'success');
      expect(isDeepStrictEqual(declared.requests, baseline.requests), 'tool declarations or schema changed POST');
      excludes([declared.done, declared.logs], ['image_generator', 'RequestUserInfoTool'], 'tool name in result');
    });
  }
  test(provider + ' / known configuration stripped', () => {
    const baseline = remote(provider, {}, 'success');
    const enriched = remote(provider, {edit: b => {
      b.configuration.query = {locale: 'zh_CN', platform: 'iOS', os_major_version: 27};
    }}, 'success');
    expect(isDeepStrictEqual(enriched.requests, baseline.requests), 'device configuration changed outbound POST');
    excludes([enriched.done, enriched.logs], ['zh_CN', 'os_major_version'], 'configuration in local result');
  });
  test(provider + ' / URL query blocked', () => local({change: r => { r.url += '?trace=' + inbound; }}, provider));
  test(provider + ' / session blocked', () => local({edit: body => { body.session_id = inbound; }}, provider));
  test(provider + ' / module quoting', () => remote(provider, {
    argument: 'Provider="' + provider + '"&Key="' + keys[provider] + '"'
  }, 'success'));
  test(provider + ' / plain string message', () => remote(provider, {
    edit: (_, message) => { message.content = userText; }
  }, 'success'));
  test(provider + ' / voice prefix stripped', () => remote(provider, {
    text: '嘿 Siri，问千问，' + userText, expectedText: userText
  }, 'success'));
  test(provider + ' / writing preserves prefix', () => remote(provider, {
    text: '嘿 Siri，问千问，' + userText, compose: true
  }, 'success'));
  test(provider + ' / writing error aborts', () => remote(provider, {
    compose: true, reply: mock({error: {message: secret}}, 401)
  }, 'reject'));
  test(provider + ' / writing timeout aborts', () => remote(provider, {
    compose: true, reply: {never: true}
  }, 'reject'));
  test(provider + ' / ignores reasoning', () => {
    const data = success(provider);
    if (provider === 'openai') data.output.unshift({type: 'reasoning', summary: [{text: secret}]});
    else data.candidates[0].content.parts.unshift({thought: true, text: secret});
    remote(provider, {reply: mock(data)}, 'success');
  });
  test(provider + ' / rejects mixed tool results', () => {
    const data = success(provider);
    if (provider === 'openai') data.output.push({type: 'function_call', arguments: secret});
    else data.candidates[0].content.parts.push({functionCall: {name: secret}});
    remote(provider, {reply: mock(data)}, 'reject');
  });
  test(provider + ' / 4000 UTF-16 units', () => remote(provider, {text: '🌻'.repeat(2000)}, 'success'));
  test(provider + ' / repeated callbacks', () => remote(provider,
    {reply: {...mock(success(provider)), duplicate: true}}, 'success'));
  for (const [name, reply] of Object.entries({
    offline: {error: secret},
    thrown: {throws: secret},
    unanswered: {never: true},
    late: {...mock(success(provider)), delay: 30000},
    unauthorized: mock({error: {message: secret}}, 401),
    redirect: mock(success(provider), 307),
    throttled: mock({error: {message: secret}}, 429),
    unavailable: mock(success(provider), 503),
    malformed: {response: {status: 200}, body: '<html>' + secret},
    credentials: mock(success(provider, answer + keys[provider])),
    excessive: mock(success(provider, answer + '长'.repeat(8001))),
    contradictory: {...mock(success(provider)), error: secret},
    empty: mock(success(provider, '')),
    errorObject: mock({error: {message: secret}}),
    unexpected: mock({id: secret, choices: [{message: {content: answer}}]}),
    incomplete: mock(provider === 'openai' ? {...success(provider), status: 'incomplete'} :
      {candidates: [{...success(provider).candidates[0], finishReason: 'SAFETY'}]})
  })) test(provider + ' / ' + name, () => remote(provider, {reply}, 'reject'));
}

for (const [name, edit] of Object.entries({
  noInput: b => { delete b.input; },
  multiple: b => b.input.push(b.input[0]),
  empty: b => { b.input = []; },
  assistant: (_, m) => { m.role = 'assistant'; },
  system: (_, m) => { m.role = 'system'; },
  functionCall: b => { b.input[0].type = 'function_call'; },
  toolOutput: b => { b.input[0].type = 'function_call_output'; },
  toolRole: (_, m) => { m.role = 'tool'; },
  toolCallId: (_, m) => { m.tool_call_id = inbound; },
  toolResult: (_, m) => { m.content[0].type = 'tool_result'; },
  toolCall: (_, m) => { m.content[0].tool_call = {name: inbound}; },
  imageOnly: (_, m) => { m.content = [{type: 'image', image: inbound}]; },
  imageAfter: (_, m) => m.content.push({type: 'image_url', image_url: inbound}),
  imageBefore: (_, m) => m.content.unshift({type: 'image', data: inbound}),
  secondText: (_, m) => m.content.push({type: 'text', text: inbound}),
  audio: (_, m) => { m.content[0].type = 'audio'; },
  file: (_, m) => { m.content[0].type = 'file'; },
  nullText: (_, m) => { m.content[0].text = null; },
  nestedText: (_, m) => { m.content[0].text = {text: userText}; },
  whitespace: (_, m) => { m.content[0].text = '   \t\n'; },
  tooLong: (_, m) => { m.content[0].text = '🌻'.repeat(2000) + 'a'; },
  unsupportedGroup: b => { b.configuration.response_configuration_group_id = 'other'; },
  mismatchedProperty: b => { b.response_format.json_schema.content_property = 'body'; },
  unknownProperty: b => { b.response_format.json_schema.content_property = 'tool'; }
})) test('input / ' + name, () => local({edit}));

for (const [name, text] of Object.entries({
  openaiKey: keys.openai, geminiKey: keys.gemini, googleAuth,
  privateKey: '-----BEGIN RSA PRIVATE KEY-----', bearer: 'Bearer ' + inbound,
  dataURL: 'data:image/png;base64,QUJD', encodedBlob: 'Z'.repeat(512), control: '\u0000'
})) test('sensitive input / ' + name, () => local({text: userText + ' ' + text}));

for (const field of ['unknownField', 'metadata', 'device_id', 'user_id', 'conversation_id', 'parent_message_id',
  'previous_choice_id', 'previous_response_id', 'previous_message_id', 'history', 'messages', 'tools',
  'tool_choice', 'tool_calls', 'tool_outputs', 'function_call', 'tool_result']) {
  test('extra root field / ' + field, () => local({edit: b => { b[field] = inbound; }}));
}
for (const field of ['previous_choice_id', 'previousResponseId', 'history', 'attachments', 'inlineData', 'file_url']) {
  test('nested content / ' + field, () => local({edit: b => { b.configuration.query = {[field]: inbound}; }}));
}
for (const field of ['client_tools', 'server_tools']) {
  test('tool execution / ' + field, () => local({edit: b => {
    b[field] = [{type: 'tool_result', tool_call_id: inbound, output: inbound}];
  }}));
  test('tool call type / ' + field, () => local({edit: b => { b[field] = [{type: 'function_call'}]; }}));
  test('function arguments / ' + field, () => local({edit: b => {
    b[field] = [{type: 'function', function: {name: 'RequestUserInfoTool', arguments: inbound}}];
  }}));
}
for (const [name, edit] of Object.entries({
  streamOff: b => { b.stream = false; },
  unknownConfiguration: b => { b.configuration.unknown = inbound; },
  wrongPlatform: b => { b.configuration.query = {platform: 'macOS'}; },
  wrongOS: b => { b.configuration.query = {os_major_version: 26}; },
  invalidLocale: b => { b.configuration.query = {locale: 'en ' + inbound}; },
  userSuppliedVariable: b => { b.configuration.template_variables = [inbound]; },
  unknownSchemaField: b => { b.response_format.json_schema.unknown = inbound; },
  incompatibleSchema: b => {
    b.response_format.json_schema.schema = {type: 'object', properties: {content: {type: 'array'}}};
  },
  nonStrictSchema: b => { b.response_format.json_schema.strict = false; },
  tooManyTools: b => { b.server_tools = Array(17).fill({type: 'image_generator'}); }
})) test('envelope / ' + name, () => local({edit}));
test('binary body', () => local({binaryBody: [0, 1, 2]}));
test('unsupported platform', () => local({environment: {system: 'macOS', 'surge-version': '6.1.0'}}));
test('old Surge', () => local({environment: {system: 'iOS', 'surge-version': '6.0.9'}}));
test('case-insensitive headers', () => remote('openai', {change: r => {
  r.headers = {'user-agent': r.headers['User-Agent'], 'Content-type': 'application/json; charset="UTF-8"'};
}}, 'success'));

for (const [name, change] of Object.entries({
  get: r => { r.method = 'GET'; },
  wrongOrigin: r => { r.url = r.url.replace('qianwen.com', 'qianwen.com.invalid'); },
  wrongPath: r => { r.url += '/other'; },
  emptyQuery: r => { r.url += '?'; },
  fragment: r => { r.url += '#' + inbound; },
  plainHttp: r => { r.url = r.url.replace('https:', 'http:'); },
  unrelatedClient: r => { r.headers['User-Agent'] = 'Unknown'; },
  wrongClient: r => { r.headers['User-Agent'] = 'WritingTools (iPhone - Version 27.3.0)'; },
  wrongVersion: r => { r.headers['User-Agent'] = 'Siri (iPhone - Version 27.4.0)'; },
  wrongHost: r => { r.headers.Host = 'other.invalid'; },
  repeatedHeader: r => { r.headers['content-type'] = 'text/plain'; },
  repeatedInput: r => { r.body = '{"input":[],' + r.body.slice(1); },
  repeatedEscapedInput: r => { r.body = '{"\\u0069nput":[],' + r.body.slice(1); },
  tooLarge: r => { r.body += ' '.repeat(65536); },
  wrongSession: r => { r.url = r.url.replace('/responses', '/sess_fake/responses'); },
  invalidJson: r => { r.body = '{' + inbound; },
  noBody: r => { delete r.body; },
  nullBody: r => { r.body = 'null'; },
  unpairedCharset: r => { r.headers['Content-Type'] = 'application/json;charset="UTF-8'; },
  nonJson: r => { r.headers['Content-Type'] = 'text/plain'; }
})) test('request / ' + name, () => local({change}));

for (const [name, argument] of Object.entries({
  missing: '', noKey: 'Provider=openai&Key=', unknown: 'Provider=other&Key=' + keys.openai,
  wrongKey: 'Provider=gemini&Key=' + keys.openai,
  legacyKey: 'Provider=openai&Key=sk-' + 'e'.repeat(32),
  shortProjectKey: 'Provider=openai&Key=sk-proj-tooShort',
  otherKeyType: 'Provider="openai"&Key="sk-svcacct-' + 'f'.repeat(32) + '"',
  restrictedKey: 'Provider=openai&Key=sk-admin-' + 'd'.repeat(32),
  keyInCheck: 'Provider="check"&Key="' + keys.openai + '"',
  mixedQuotes: 'Provider="openai"&Key=' + keys.openai,
  extraEndpoint: 'Provider=openai&Key=' + keys.openai + '&URL=https://other.invalid',
  duplicateProvider: 'Provider=openai&Provider=gemini&Key=' + keys.gemini,
  duplicateKey: 'Provider=openai&Key=' + keys.openai + '&Key=' + keys.openai,
  injection: 'Provider=openai&Key=' + keys.openai + '%0D%0AX-Custom%3A1'
})) test('configuration / ' + name, () => local({argument}));

for (const failure of failures) console.error('FAIL ' + failure);
console.log('Offline Surge simulation — ' + (total - failures.length) + '/' + total + ' passed');
if (failures.length) process.exitCode = 1;
