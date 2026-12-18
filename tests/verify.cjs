'use strict';
// No setup scripts, network, user profile, API secrets or npm dependencies.
const {readFileSync} = require('node:fs');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const assert = require('node:assert/strict');
const base = path.join(__dirname, '..', 'Surge');
function fixed(name, expected) {
  const buf = readFileSync(path.join(base, name));
  const actual = createHash('sha256').update(buf).digest('hex');
  assert.equal(actual, expected, 'Unrecognized ' + name + '. Stopping before simulation.');
  return buf.toString('utf8');
}
const js = fixed('LocalRelay.js','5c6910335738593dd8328a55ed9d412bb3df15fe39846f3056b3cafbe2fbae7d');
const mod = fixed('LocalRelay.sgmodule','0a06eef07cb3fc59e1ae333d153a22d7ba51a603db9b3eeebe0a23434a3e87ed');
const {simulate} = require('./surge-vm.cjs');
const host = 'prod-yabuli.qianwen.com';
const lines = mod.trim().split(/\r?\n/).map(s => s.trim()).filter(Boolean);
const item = p => {
  const rows = lines.filter(l => l.startsWith(p + ' = '));
  assert.equal(rows.length, 1);
  return rows[0].slice(p.length + 3);
};
assert.deepEqual(lines.filter(l => l.startsWith('[')), ['[Rule]', '[Script]', '[MITM]']);
assert.equal(item('#!name'), 'LocalRelay');
assert.equal(item('#!version'), '0.1.0-alpha');
assert.equal(item('hostname'), host);
assert.equal(item('client-source-address'), '127.0.0.1, ::1');
assert.equal(item('skip-server-cert-verify'), 'false');
assert.equal(item('#!arguments'), 'Provider:"check",Key:""');
assert.ok(lines.includes('DOMAIN,' + host + ',REJECT,extended-matching'));
assert.ok(!/pre-matching|#!include|https?:\/\//.test(mod));
assert.ok(!/console\.|persistentStore|localStorage|new Function|eval\(|\$notification|\.fetch\(|\$httpAPI|require\(/.test(js));
assert.equal(js.split('$httpClient.post(').length, 2);
const opts = Object.fromEntries(item('LocalRelay').split(', ').map(s => [s.slice(0,s.indexOf('=')),s.slice(s.indexOf('=')+1)]));
assert.equal(opts['script-path'],'LocalRelay.js');
assert.equal(opts.type,'http-request');
assert.equal(opts.engine,'jsc');
assert.equal(opts['requires-body'],'true');
assert.equal(opts.timeout,'30');
assert.equal(opts['max-size'],'65536');
const matches = new RegExp(opts.pattern);
const first = 'https://' + host + '/v1/sessions/responses';
assert.ok(matches.test(first));
assert.ok(matches.test(first.replace('/responses','/sess_0123/responses')));
for (const out of ['https://api.openai.com/v1/responses','https://oauth2-open.qianwen.com/gateway/oauth2/me',
    first.replace(host,host+'.invalid'),first.replace('https:','http:'),first+'/other']) assert.ok(!matches.test(out));
// Construct complete inputs, including tool declarations & response schemas
// from the structure in upstream test/helpers.mjs. Only dummy content is used.
const data = writing => {
  const fields = writing ? {body:{type:'string'},refinements:{type:'array',items:{type:'string'}}}
    : {content:{type:'string'},summary:{type:'string'},suggestions:{type:'array',items:{type:'string'}}};
  return {
    client_tools:[{type:'function',function:{name:writing?'RequestUserInfoTool':'call_emergency_services',strict:true}}],
    configuration:{query:{locale:'zh_CN',os_major_version:27,platform:'iOS'},
      response_configuration_group_id:writing?'compose_none':'siri.multimodal.noRTI',
      template_variable_definition_overrides:[],template_variables:[]},
    input:[{type:'message',message:{role:'user',content:[{type:'text',text:'无敏感内容的本机验证'}]}}],
    response_format:{type:'json_schema',json_schema:{name:'response',strict:true,content_property:writing?'body':'content',
      schema:{type:'object',properties:fields,required:Object.keys(fields),additionalProperties:false}}},
    server_tools:[{type:'image_generator'}],stream:true
  };
};
let total = 0;
function exercise(provider,writing,mutate) {
  const key = provider==='check' ? '' : (provider==='openai'?'sk-proj-':'AQ.')+'q'.repeat(40);
  const argument = opts.argument.replace('{{{Provider}}}',provider).replace('{{{Key}}}',key);
  const request = {url:first,method:'POST',headers:{Host:host,'Content-Type':'application/json',
    'User-Agent':(writing?'WritingTools':'Siri')+' (iPhone - Version 27.3.0)'}};
  const body = data(writing);
  if (mutate) mutate(body, request);
  request.body = JSON.stringify(body);
  const state = simulate(js,{argument,request,replies:[{response:{status:429},body:'dummy rate limit'}]});
  assert.ok(!state.failure && !state.logs.length && !state.forbidden.length);
  assert.equal(state.done.length,1);
  assert.ok(state.done[0].response || state.done[0].abort===true);
  if (mutate) assert.equal(state.done[0].abort,true);
  else if(provider==='check') assert.ok(state.done[0].response.body.includes('LocalRelay 自检通过，未调用模型。'));
  else if(writing) assert.equal(state.done[0].abort,true);
  else assert.ok(state.done[0].response.body.includes('E04'));
  assert.equal(state.requests.length,mutate || provider==='check'?0:1);
  total++;
}
for (const writing of [false,true]) for (const provider of ['check','openai','gemini']) {
  exercise(provider,writing);
  for (const mutate of [
    b=>{b.client_tools[0].function.name='UnknownTool';},
    b=>{b.server_tools.push({type:'unknown'});},
    b=>{b.response_format.json_schema.schema.properties.private={type:'string'};},
    b=>{b.response_format.json_schema.schema.additionalProperties=true;},
    b=>{b.input[0].message.content[0].type='inlineData';},
    b=>{b.response_format.json_schema.schema.required.push('future');},
    (b,r)=>{r.url=first.replace('/responses','/sess_0123/responses');},
    (b,r)=>{r.url=first+'?session_id=old';},
    (b,r)=>{r.headers['Content-Type']='application/json;charset="UTF-8';}
  ]) exercise(provider,writing,mutate);
}
console.log('Pinned bytes and module checks passed. Template simulations: '+total+'/'+total);
for (const [file, arg] of [['run.cjs',path.join(base,'LocalRelay.js')],['independent.cjs',base]]) {
  execFileSync(process.execPath,[path.join(__dirname,file),arg],{stdio:'inherit',windowsHide:true});
}
console.log('Offline checks passed. No live service, iPhone or Surge engine was used.');
