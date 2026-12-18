'use strict';

// Offline harness for the trusted, locally built script. The vm module is not
// a security boundary. Supply only synthetic data, never a real key or trace.
const vm = require('node:vm');

function install(spec) {
  const state = {requests: [], done: [], logs: [], forbidden: [], pending: 0, time: 0};
  const queue = new Map();
  let serial = 0;
  const snapshot = value => JSON.parse(JSON.stringify(value, (_, v) => {
    if (v === undefined) return '[undefined]';
    if (typeof v === 'function') return '[function]';
    if (v instanceof ArrayBuffer) return Array.from(new Uint8Array(v));
    if (ArrayBuffer.isView(v)) return Array.from(v);
    return v;
  }));
  const block = name => (...args) => {
    state.forbidden.push({name, args: snapshot(args)});
    throw new Error('unexpected ' + name);
  };
  const blockedObject = name => new Proxy({}, {
    get: (_, key) => block(name + '.' + String(key)),
    set: block(name + '.set')
  });
  function schedule(f, ms = 0, ...args) {
    const id = ++serial;
    queue.set(id, {id, time: state.time + Math.max(0, Number(ms) || 0), f, args});
    return id;
  }
  function post(options, callback) {
    const i = state.requests.length;
    state.requests.push(snapshot(options));
    if (!options || typeof options !== 'object' || Array.isArray(options) ||
        typeof callback !== 'function') return block('bad POST signature')(options);
    const reply = (spec.replies || [])[i] || {error: 'unmocked POST'};
    if (reply.throws) throw new Error('simulated failure ' + reply.throws);
    if (reply.never) return;
    const fire = () => callback(reply.error || null, reply.response, reply.body);
    if (reply.sync) fire();
    else schedule(fire, reply.delay || 0);
    if (reply.duplicate) schedule(fire, (reply.delay || 0) + 1);
  }
  const log = (...args) => state.logs.push(snapshot(args));
  Object.assign(globalThis, {
    $request: spec.request,
    $environment: spec.environment || {system: 'iOS', 'surge-version': '6.1.0'},
    $argument: spec.argument,
    $httpClient: new Proxy({post}, {
      get: (obj, key) => key === 'post' ? obj.post : block('$httpClient.' + String(key))
    }),
    $done: (...args) => {
      state.done.push(snapshot(args[0]));
      state.doneAt = state.time;
      if (args.length !== 1) state.forbidden.push({name: 'bad $done arity'});
    },
    $notification: blockedObject('$notification'),
    $persistentStore: blockedObject('$persistentStore'),
    $prefs: blockedObject('$prefs'),
    $task: blockedObject('$task'),
    $httpAPI: block('$httpAPI'),
    fetch: block('fetch'),
    console: new Proxy({}, {get: () => log}),
    setTimeout: schedule,
    clearTimeout: id => queue.delete(id)
  });
  if (spec.binaryBody && spec.request) {
    spec.request.body = new Uint8Array(spec.binaryBody).buffer;
  }
  return {
    step() {
      if (!queue.size) return false;
      const [next] = Array.from(queue.values()).sort((a, b) => a.time - b.time || a.id - b.id);
      queue.delete(next.id);
      state.time = next.time;
      next.f(...next.args);
      return true;
    },
    inspect() {
      state.pending = queue.size;
      return JSON.stringify(state);
    }
  };
}

function simulate(source, spec) {
  const context = vm.createContext({}, {
    codeGeneration: {strings: false, wasm: false},
    microtaskMode: 'afterEvaluate'
  });
  const run = code => vm.runInContext(code, context, {timeout: 1000});
  const payload = JSON.stringify(JSON.stringify(spec));
  run('const __surgeOffline = (' + install.toString() + ')(JSON.parse(' + payload + '));');
  let failure;
  try {
    run(source);
    for (let i = 0; i < 30 && run('__surgeOffline.step()'); i++) { /* drain */ }
  } catch (e) {
    failure = String(e && e.name || 'uncaught');
  }
  const state = JSON.parse(run('__surgeOffline.inspect()'));
  if (failure) state.failure = failure;
  return state;
}

module.exports = {simulate};
