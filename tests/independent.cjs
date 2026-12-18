'use strict';
// Node.js 22+, no npm packages. Run only on a trusted copy of this bundle.
// Usage: node independent.cjs [path/to/Surge]
// All inputs and replies are synthetic. Node's vm is NOT a security sandbox.
// Hashes tie these checks to two specific files. They do not authenticate the bundle.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createHash} = require('node:crypto');
const locations = ['../Surge','./Surge'].map(p=>path.resolve(__dirname,p));
const base = process.argv[2] ? path.resolve(process.argv[2]) :
  locations.find(dir=>fs.existsSync(path.join(dir,'LocalRelay.js')));
if (!base || process.argv.length>3) {
  console.error('Usage: node independent.cjs [path/to/Surge]');
  process.exit(2);
}
const expectedHashes = {
  js:'5c6910335738593dd8328a55ed9d412bb3df15fe39846f3056b3cafbe2fbae7d',
  sgmodule:'0a06eef07cb3fc59e1ae333d153a22d7ba51a603db9b3eeebe0a23434a3e87ed'
};
const read = ext => {
  const bytes = fs.readFileSync(path.join(base,'LocalRelay.'+ext));
  const actual = createHash('sha256').update(bytes).digest('hex');
  console.log('LocalRelay.'+ext,actual);
  if (actual!==expectedHashes[ext]) {
    console.error('Hash mismatch. No simulation was run.');
    process.exit(2);
  }
  return bytes.toString('utf8');
};
const script = read('js');
const mod = read('sgmodule');
const mismatch = [];
let total = 0;
const env = {system:'iOS','surge-version':'6.1.0'};
const canned = {
  openai: {status:'completed', output:[{type:'message',role:'assistant',content:[{type:'output_text',text:'测试回复'}]}]},
  gemini: {candidates:[{finishReason:'STOP',content:{role:'model',parts:[{text:'测试回复'}]}}]}
};
const urls = {
  openai:'https://api.openai.com/v1/responses',
  gemini:'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'
};
const keys = {check:'',openai:'sk-proj-'+'0'.repeat(32),gemini:'AQ.'+'0'.repeat(44)};
const domain='prod-yabuli.qianwen.com';
const reqUrl='https://'+domain+'/v1/sessions/responses';
const lines = mod.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const entry = lines.find(l=>l.startsWith('LocalRelay = '))||'';
const match = entry.match(/pattern=([^,]+)/);
const pattern = match ? new RegExp(match[1]) : /^(?!)$/;
const checks = {
  offlineDefault: lines.includes('#!arguments = Provider:"check",Key:""'),
  localScript:entry.includes('script-path=LocalRelay.js,')&&!entry.includes('script-path=http'),
  exactHost:lines.includes('hostname = '+domain),
  localClient:lines.includes('client-source-address = 127.0.0.1, ::1'),
  verifyTLS:lines.includes('skip-server-cert-verify = false'),
  fallbackRule:lines.includes('DOMAIN,'+domain+',REJECT,extended-matching'),
  firstRequest:pattern.test(reqUrl),
  noWrongDomain:!pattern.test(reqUrl.replace(domain,'example.invalid')),
  bodyLimit:entry.includes('max-size=65536,') && entry.includes('requires-body=true,'),
  noRemoteAssets:!mod.includes('https://')&&!mod.includes('http://')
};
for (const [name,pass] of Object.entries(checks)) {
  ++total;
  if (!pass) mismatch.push([name,'module']);
}
function run(test,provider,mode,change,compose=false,status=200) {
  ++total;
  const msg = {
    configuration:{response_configuration_group_id:compose?'compose_none':'siri.multimodal.noRTI'},
    response_format:{type:'json_schema',json_schema:{content_property:compose?'body':'content',name:'response',strict:true}},
    input:[{type:'message',message:{role:'user',content:[{type:'text',text:'测试输入'}]}}]
  };
  const req = {method:'POST',url:reqUrl,headers:{Host:domain,'Content-Type':'application/json',
    'User-Agent':(compose?'WritingTools':'Siri')+' (iPhone - Version 27.3.0)', 'X-Trace':'TestCanary',Authorization:'TestCanary'}};
  if(change) change(msg,req);
  req.body=JSON.stringify(msg);
  const key=keys[provider];
  const state={calls:[],done:[],logs:[],timers:[]};
  const ctx={
    $request:req,$environment:env, $argument:'Provider="'+provider+'"&Key="'+key+'"',
    $done:r=>state.done.push(r),setTimeout:f=>state.timers.push(f),
    console:{log:()=>state.logs.push('logged')},
    $httpClient:{post:(opts,cb)=>{
      state.calls.push(opts);
      cb(null,{status,headers:{'Content-Type':'application/json'}},JSON.stringify(canned[provider]));
    }}
  };
  vm.runInNewContext(script,ctx,{timeout:800,contextCodeGeneration:{strings:false,wasm:false}});
  for(const tick of state.timers) tick();
  const issues = [];
  const output = JSON.stringify(state.done);
  if (state.logs.length || output.includes('TestCanary') || output.includes('测试输入') ||
      (key && output.includes(key))) issues.push('confidentiality');
  const expected = mode==='success'||mode==='error'?1:0;
  if (state.calls.length!==expected) issues.push('POST count '+state.calls.length+' expected '+expected);
  for (const opts of state.calls) {
    if (opts.url!==urls[provider] || opts['auto-redirect']!==false || opts['auto-cookie']!==false ||
        opts.insecure!==false || opts.body.includes(key) || JSON.stringify(opts).includes('TestCanary') ||
        !opts.body.includes('测试输入') || opts.body.includes('response_configuration_group_id')) issues.push('egress');
    if (provider==='openai' && (opts.headers.Authorization!=='Bearer '+key ||
        Object.hasOwn(opts.headers,'x-goog-api-key') || JSON.parse(opts.body).store!==false)) issues.push('OpenAI settings');
    if (provider==='gemini' && (opts.headers['x-goog-api-key']!==key ||
        Object.hasOwn(opts.headers,'Authorization'))) issues.push('Gemini settings');
  }
  const completion=state.done[0];
  if (state.done.length!==1 || !(completion?.response||completion?.abort===true)) issues.push('completion');
  if (mode==='success' && !output.includes('测试回复')) issues.push('missing reply');
  if (mode==='check' && !output.includes('未调用模型')) issues.push('missing check');
  if (mode==='block' && output.includes('测试回复')) issues.push('unexpected reply');
  if (mode==='error' && (output.includes('测试回复') || (compose&&!completion?.abort))) issues.push('error reply');
  if (issues.length) mismatch.push([test,provider,issues]);
  return JSON.stringify(state.calls);
}
// Synthetic equivalent of the Compose request shape in upstream test/helpers.mjs.
function withComposeEnvelope(body) {
  body.client_tools=[{type:'function',function:{name:'RequestUserInfoTool',strict:true}}];
  Object.assign(body.configuration,{
    query:{locale:'zh_CN',os_major_version:27,platform:'iOS'},
    template_variable_definition_overrides:[],template_variables:[]
  });
  body.response_format.json_schema.schema={
    type:'object',properties:{body:{type:'string'},refinements:{type:'array',items:{type:'string'}}},
    required:['body','refinements'],additionalProperties:false
  };
  body.server_tools=[{type:'image_generator'}];
  body.stream=true;
}
for (const provider of ['check','openai','gemini']) {
  const mode = provider==='check'?'check':'success';
  const plain = run('plain Compose',provider,mode,null,true);
  const rich = run('declared tools',provider,mode,withComposeEnvelope,true);
  ++total;
  if (plain!==rich) mismatch.push(['additional metadata changed outgoing request',provider]);
}
for (const [name,change] of Object.entries({
  unknownClientTool:b=>b.client_tools[0].function.name='UnknownTool',
  unknownServerTool:b=>b.server_tools[0].type='other_tool',
  toolArguments:b=>b.client_tools[0].function.arguments={},
  toolInvocation:b=>b.server_tools[0].type='image_generator_call',
  unexpectedProperty:b=>b.response_format.json_schema.schema.properties.extra={type:'string'},
  wrongSchemaType:b=>b.response_format.json_schema.schema.properties.body.type='array',
  requestInput:b=>b.configuration.template_variables.push('test'),
  configMismatch:b=>b.configuration.response_configuration_group_id='siri.visualIntelligenceCamera',
  unknownRoot:b=>b.envelope='unknown',
})) run(name,'gemini','block',body=>{withComposeEnvelope(body);change(body);},true);
for(const compose of [false,true]) {
  run('local','check','check',null,compose);
  for(const p of ['openai','gemini']) {
    run('text',p,'success',null,compose);
    run('string content',p,'success',b=>b.input[0].message.content='测试输入',compose);
    for(const status of [307,401,429,503]) run('error '+status,p,'error',null,compose,status);
  }
}
for(const [test,change] of Object.entries({
  additionalInput:b=>b.input.push(b.input[0]),
  mediaPart:b=>b.input[0].message.content.push({type:'image_url'}),
  visual:(b,r)=>r.headers['User-Agent']='VisualIntelligence (iPhone - Version 27.3.0)',
  continuation:(b,r)=>r.url=reqUrl.replace('sessions/','sessions/sess_test/'),
  query:(b,r)=>r.url+='?session_id=test',
  previousSession:b=>b.previous_session_id='test',
  feature:b=>b.configuration.mode='vision',
  unknown:b=>b.future_mode='test',
  nonTextSchema:b=>b.response_format.type='image',
  errorMarker:b=>b.error={code:400},
  imageTool:b=>b.tools=[{type:'image_generation'}],
  context:b=>b.conversation={id:'test'},
  malformedMime:(b,r)=>r.headers['Content-Type']='application/json; charset="UTF-8',
})) run(test,'openai','block',change);
for (const failed of mismatch) console.error('FAIL',JSON.stringify(failed));
console.log('Independent static and simulated checks: '+(total-mismatch.length)+'/'+total+' passed');
process.exitCode=mismatch.length?1:0;
