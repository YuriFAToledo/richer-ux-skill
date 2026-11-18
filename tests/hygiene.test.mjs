import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { scan, mergeConfigs } from '../scripts/scan-hygiene.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, '..', 'scripts', 'scan-hygiene.mjs');
const GENERIC = JSON.parse(readFileSync(join(HERE, '..', 'scripts', 'hygiene-terms.json'), 'utf8'));

// Fictional private list: the shape of a real one, with made-up names only.
const PRIVATE = {
  terms: [
    { term: 'Acme', word: true, ci: true },
    { term: 'Jane', word: true },
    { term: 'internal-repo', ci: true },
    { term: '/secret-route' },
  ],
  patterns: [],
};
const CONFIG = mergeConfigs(GENERIC, PRIVATE);

// Generic sensitive shapes are assembled at runtime so this file stays clean under the scan.
const bad = {
  path: ['C:', '/Users', '/x'].join(''),
  home: ['/ho', 'me/', 'alice/project'].join(''),
  cnpj: ['12', '.345', '.678', '/0001', '-90'].join(''),
  mail: ['someone', '@', 'corp', '.io'].join(''),
  token: ['gh', 'p_', 'a'.repeat(24)].join(''),
};

function fixture(files) {
  const root = mkdtempSync(join(tmpdir(), 'hygiene-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = join(root, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

test('clean tree has no findings and CLI exits 0 with generic patterns only', () => {
  const root = fixture({ 'a.md': 'Nothing private here.\nnoreply@anthropic.com and a@example.com are fine.\n' });
  try {
    assert.deepEqual(scan(root, CONFIG), []);
    const r = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8', env: { ...process.env, RICHER_UX_HYGIENE_TERMS: '' } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /only generic patterns ran/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('each forbidden class is reported with file and line', () => {
  const root = fixture({
    'docs/x.md': 'ok\nAcme aqui\n',
    'y.txt': 'l1\nl2\nJane\n',
    'z.md': `${bad.path}\n${bad.cnpj}\n${bad.mail}\n${bad.token}\ninternal-repo\n${bad.home}\n`,
  });
  try {
    const f = scan(root, CONFIG);
    const has = (file, line, term) => f.some((x) => x.file === file && x.line === line && x.term === term);
    assert.ok(has('docs/x.md', 2, 'Acme'));
    assert.ok(has('y.txt', 3, 'Jane'));
    assert.ok(has('z.md', 1, 'windows-user-path'));
    assert.ok(has('z.md', 2, 'CNPJ'));
    assert.ok(has('z.md', 3, 'e-mail'));
    assert.ok(has('z.md', 4, 'token'));
    assert.ok(has('z.md', 5, 'internal-repo'));
    assert.ok(has('z.md', 6, 'home-path'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('generic patterns alone do not flag private names; the merged list does', () => {
  const root = fixture({ 'a.md': 'Acme and Jane\n' });
  try {
    assert.deepEqual(scan(root, GENERIC), []);
    assert.equal(scan(root, CONFIG).length, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('CLI merges a private list from --terms and from RICHER_UX_HYGIENE_TERMS', () => {
  const root = fixture({ 'docs/x.md': 'ok\nAcme aqui\n', 'terms.json': JSON.stringify(PRIVATE) });
  const terms = join(root, 'terms.json');
  try {
    const a = spawnSync(process.execPath, [SCRIPT, '--root', root, '--terms', terms], { encoding: 'utf8' });
    assert.equal(a.status, 1);
    assert.ok(a.stderr.includes('docs/x.md:2:Acme'), a.stderr);
    const b = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8', env: { ...process.env, RICHER_UX_HYGIENE_TERMS: terms } });
    assert.equal(b.status, 1);
    assert.ok(b.stderr.includes('docs/x.md:2:Acme'), b.stderr);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('whole-word terms do not match inside longer words; node_modules is skipped', () => {
  const root = fixture({
    'a.md': 'Janeiro and Acmed are not names\n',
    'node_modules/pkg/index.js': '// Acme\n',
  });
  try {
    assert.deepEqual(scan(root, CONFIG), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
