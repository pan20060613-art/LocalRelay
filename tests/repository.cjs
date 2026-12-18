'use strict';
// Check a complete, clean source tree before testing or packaging.
// No subprocess, network, user profile lookup or third-party dependency.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname, '..');
const write = process.argv.length === 3 && process.argv[2] === '--write';
assert.ok(write || process.argv.length === 2, 'Usage: node tests/repository.cjs [--write]');
const version = '0.1.0-alpha';
const manifest = 'SHA256SUMS.txt';
const logo = 'assets/logo.png';
const cover = 'assets/cover.jpg';
const allowed = [
  '.gitattributes', '.gitignore', '.github/ISSUE_TEMPLATE/bug.yml',
  '.github/pull_request_template.md', '.github/workflows/verify.yml',
  'README.md', 'README.en.md', 'CHANGELOG.md', 'CONTRIBUTING.md',
  'PRIVACY.md', 'SECURITY.md', 'LICENSE',
  logo, cover,
  'docs/DEVICE-TEST.md', 'docs/DEVICE-TEST.zh-CN.md',
  'docs/INSTALL.md', 'docs/INSTALL.zh-CN.md', 'docs/INSTALL.zh-CN.html',
  'docs/REVIEW.md', 'docs/THREAT-MODEL.md',
  'Surge/LocalRelay.js', 'Surge/LocalRelay.sgmodule',
  'tests/verify.cjs', 'tests/independent.cjs', 'tests/run.cjs',
  'tests/surge-vm.cjs', 'tests/repository.cjs'
].sort();
const file = name => path.join(root, name);
const read = name => fs.readFileSync(file(name));
const hash = data => createHash('sha256').update(data).digest('hex');
const names = new Set([...allowed, manifest]);
const dirs = new Set([...names].flatMap(name => {
  const parts = name.split('/');
  return parts.slice(1).map((_, i) => parts.slice(0, i+1).join('/'));
}));
function inventory(prefix = '') {
  for (const item of fs.readdirSync(file(prefix), {withFileTypes: true})) {
    if (!prefix && item.name === '.git') continue;
    const name = prefix + item.name;
    if (item.isDirectory() && dirs.has(name)) inventory(name + '/');
    else assert.ok(item.isFile() && names.has(name) && fs.lstatSync(file(name)).nlink === 1,
      'Unexpected file, directory or link. Check the clean export before continuing.');
  }
}
inventory();
const data = new Map();
let sums = '';
const suspect = [
  /\bsk-(?:proj-|svcacct-|admin-)?[a-z0-9_-]{24,}/i,
  /\b(?:AIza|AQ\.)[\w.-]{30,}/, /\b(?:github_pat_|gh[pousr]_)[a-zA-Z0-9_]{28,}/,
  /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----\s+[a-z0-9+/=]{32,}/i,
  /[a-z]:[\\/]Users[\\/][^\s/\\]+/i, /\/(?:Users|home)\/[a-z0-9._-]+\//i
];
for (const name of allowed) {
  const bytes = read(name);
  sums += hash(bytes) + '  ' + name + '\n';
  if (name === logo || name === cover) {
    // Check the two binary assets without decoding or normalizing their bytes.
    if (name === logo) {
      assert.ok(bytes.length > 45 && bytes.subarray(0,16).toString('hex') === '89504e470d0a1a0a0000000d49484452'
        && bytes.readUInt32BE(16) && bytes.readUInt32BE(20) && bytes.includes('IDAT')
        && bytes.subarray(-12).toString('hex') === '0000000049454e44ae426082', 'Expected a PNG logo');
    } else {
      assert.ok(bytes.length < 1000000, 'Social preview must be under 1 MB');
      assert.ok(bytes.subarray(0,3).toString('hex') === 'ffd8ff' && bytes.includes(Buffer.from('ffda','hex'))
        && bytes.subarray(-2).toString('hex') === 'ffd9', 'Expected a JPEG cover');
    }
    const raw = bytes.toString('latin1');
    assert.ok(!suspect.some(re => re.test(raw)), 'Check possible credential or local path in ' + name);
    continue;
  }
  const str = bytes.toString('utf8');
  assert.ok(bytes.equals(Buffer.from(str)) && str.endsWith('\n') && !/[\u0000\r\ufeff]/.test(str),
    'Expected UTF-8 text and LF in ' + name);
  assert.ok(!suspect.some(re => re.test(str)), 'Check possible credential or local path in ' + name);
  assert.ok(!str.includes('Siri' + 'Local') && !str.includes('Siri Local' + ' Text'), 'Old name in ' + name);
  data.set(name, str);
}

const get = name => data.get(name);
const js = 'Surge/LocalRelay.js';
const mod = 'Surge/LocalRelay.sgmodule';
for (const name of [js, mod, 'README.md', 'README.en.md', 'SECURITY.md', 'CHANGELOG.md',
  'docs/REVIEW.md', 'docs/INSTALL.zh-CN.html', 'docs/INSTALL.zh-CN.md', 'docs/INSTALL.md']) {
  assert.ok(get(name).includes(version), 'Version mismatch in ' + name);
}
for (const name of ['tests/verify.cjs','tests/independent.cjs','docs/INSTALL.zh-CN.html',
  'docs/INSTALL.zh-CN.md','docs/REVIEW.md']) {
  for (const product of [js, mod]) {
    assert.ok(get(name).includes(hash(get(product))), 'Review pinned runtime hash in ' + name);
  }
}
assert.ok(get(mod).includes('#!arguments = Provider:"check",Key:""'));
assert.ok(get(mod).includes('script-path=LocalRelay.js,'));
assert.ok(get('LICENSE').includes('Copyright (c) 2026 baby (Yu9191)'));
assert.ok(get('.gitattributes').includes('*.sgmodule text eol=lf'));
for (const ext of ['png', 'jpg']) {
  assert.ok(get('.gitattributes').split('\n').includes('*.' + ext + ' binary'));
}
for (const name of ['README.md', 'README.en.md']) {
  assert.match(get(name), /!\[[^\]\n]+\]\(assets\/cover\.jpg\)/, 'Missing local cover image in ' + name);
}
for (const name of ['README.md', 'README.en.md', 'docs/INSTALL.zh-CN.md', 'docs/INSTALL.md',
  'docs/INSTALL.zh-CN.html', 'docs/DEVICE-TEST.zh-CN.md', 'docs/DEVICE-TEST.md']) {
  assert.ok(get(name).includes('LocalRelay 自检通过，未调用模型。'), 'Check message missing in ' + name);
}
for (const name of ['docs/DEVICE-TEST.zh-CN.md', 'docs/DEVICE-TEST.md']) {
  const rows = [...get(name).matchAll(/^\| ([ABCFR]\d+) \|.*\| (待测|Pending) \|$/gm)];
  assert.equal(rows.map(row => row[1]).join(' '), 'A1 A2 A3 A4 A5 A6 A7 B1 B2 C1 C2 F1 F2 R1 R2');
}
const html = get('docs/INSTALL.zh-CN.html');
assert.ok(html.includes("default-src 'none'") && !/<(?:script|iframe|object|form|img|link)\b|\son\w+\s*=|url\s*\(/i.test(html));
let refs = 0;
for (const [name, str] of data) {
  if (!/\.(?:md|html)$/.test(name)) continue;
  const links = name.endsWith('.md') ? /\]\(([^)]+)\)/g : /href="([^"]+)"/g;
  for (const [, link] of str.matchAll(links)) {
    if (link.startsWith('https://')) {
      const u = new URL(link);
      assert.ok(!u.username && !u.password && !u.search, 'Unexpected link in ' + name);
      continue;
    }
    const [relative, fragment] = link.split('#');
    const target = relative ? path.posix.join(path.posix.dirname(name), relative) : name;
    assert.ok(names.has(target), 'Broken reference in ' + name + ' to ' + target);
    if (fragment) {
      const doc = get(target);
      assert.ok(doc, 'Anchor requires a text file in ' + name + ' to ' + target);
      const headings = [...doc.matchAll(/^#+ (.+)$/gm)]
        .map(m => m[1].toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/ /g, '-'));
      assert.ok(doc.includes('id="' + fragment + '"') || headings.includes(fragment),
        'Unresolved anchor in ' + name + ' to ' + fragment);
    }
    refs++;
  }
}
const ci = get('.github/workflows/verify.yml');
assert.ok(ci.includes('permissions:\n  contents: read\n\n') && ci.includes('persist-credentials: false'));
assert.ok(!/pull_request_target|secrets\.|write-all|id-token:|upload-artifact|gh release|git push/i.test(ci));
const uses = [...ci.matchAll(/^\s*uses:\s+(\S+)/gm)].map(m => m[1]);
assert.equal(uses.length, 2);
assert.match(uses[0], /^actions\/checkout@[a-f0-9]{40}$/);
assert.match(uses[1], /^actions\/setup-node@[a-f0-9]{40}$/);
assert.deepEqual([...ci.matchAll(/^\s*run: (.+)$/gm)].map(m => m[1]),
  ['node tests/repository.cjs', 'node tests/verify.cjs']);
if (write) fs.writeFileSync(file(manifest), sums, 'utf8');
assert.ok(read(manifest).equals(Buffer.from(sums)), 'Manifest mismatch. Review changes before updating checksums.');
console.log('Repository checks passed. ' + allowed.length + ' hashes, ' + refs + ' local references, 15 pending device cases.');
