import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { hash12, checkPairs, listPairs } from '../scripts/check-docs-sync.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'check-docs-sync.mjs');

function fixture(files) {
  const root = mkdtempSync(join(tmpdir(), 'docs-sync-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = join(root, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

function run(root, ...extra) {
  return spawnSync(process.execPath, [SCRIPT, '--root', root, ...extra], { encoding: 'utf8' });
}

test('hash12 ignores CRLF and has 12 hex chars', () => {
  assert.match(hash12('a\nb'), /^[0-9a-f]{12}$/);
  assert.equal(hash12('a\r\nb'), hash12('a\nb'));
});

test('up-to-date pair passes', () => {
  const src = '# Titulo\n';
  const root = fixture({
    'docs/pt-BR/a.md': src,
    'docs/en/a.md': `<!-- source: ${hash12(src)} -->\n# Title\n`,
  });
  try {
    const r = run(root);
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stdout, /stale translation/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('stale translation warns but exits 0', () => {
  const root = fixture({
    'docs/pt-BR/a.md': '# novo\n',
    'docs/en/a.md': '<!-- source: 000000000000 -->\n# old\n',
  });
  try {
    const r = run(root);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /stale translation/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('missing translation exits 1', () => {
  const root = fixture({ 'docs/pt-BR/a.md': '# a\n' });
  try {
    const r = run(root);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /translation missing/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('missing marker exits 1', () => {
  const root = fixture({ 'docs/pt-BR/a.md': '# a\n', 'docs/en/a.md': '# a\n' });
  try {
    const r = run(root);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no <!-- source/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('README and examples pairs are discovered', () => {
  const root = fixture({
    'README.pt-BR.md': '# r\n',
    'README.md': '# r\n',
    'examples/x.pt-BR.md': '# x\n',
    'examples/x.en.md': '# x\n',
  });
  try {
    const sources = listPairs(root).map((p) => `${p.source}>${p.target}`);
    assert.deepEqual(sources.sort(), ['README.pt-BR.md>README.md', 'examples/x.pt-BR.md>examples/x.en.md']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('--write adds and refreshes markers, then check passes', () => {
  const root = fixture({
    'docs/pt-BR/a.md': '# a\n',
    'docs/en/a.md': '# a\n',
    'docs/pt-BR/b.md': '# b\n',
    'docs/en/b.md': '<!-- source: 000000000000 -->\n# b\n',
  });
  try {
    const w = run(root, '--write');
    assert.equal(w.status, 0, w.stderr);
    assert.match(readFileSync(join(root, 'docs/en/a.md'), 'utf8'), new RegExp(`^<!-- source: ${hash12('# a\n')} -->\n# a\n`));
    assert.match(readFileSync(join(root, 'docs/en/b.md'), 'utf8'), new RegExp(`^<!-- source: ${hash12('# b\n')} -->\n# b\n`));
    const r = checkPairs(root);
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.warnings, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
