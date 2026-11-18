import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HarnessError,
  checkGoto,
  isInsideRepo,
  isWriteMethod,
  loadPlaywright,
  parseArgs,
  parseSteps,
  parseTarget,
  parseViewport,
  shouldBlockRequest,
  assertOutsideRepos,
} from '../sim/playwright/harness.mjs';
import { blend, contrastRatio, evaluateContrast, isLargeText, requiredRatio } from '../scripts/collect.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HARNESS = path.join(ROOT, 'sim', 'playwright', 'harness.mjs');

// ---- write-method blocking ----

test('POST, PUT, PATCH and DELETE are write methods; GET, HEAD, OPTIONS are not', () => {
  for (const m of ['POST', 'PUT', 'PATCH', 'DELETE', 'post', 'delete']) assert.equal(isWriteMethod(m), true, m);
  for (const m of ['GET', 'HEAD', 'OPTIONS', 'get']) assert.equal(isWriteMethod(m), false, m);
  assert.equal(isWriteMethod('PROPPATCH'), true, 'unknown methods are blocked by default');
});

test('writes are blocked by default and the reason is logged', () => {
  const d = shouldBlockRequest({ method: 'POST', url: 'https://app.test/api/save' });
  assert.equal(d.block, true);
  assert.match(d.reason, /write-method:POST/);
  assert.equal(shouldBlockRequest({ method: 'GET', url: 'https://app.test/api/list' }).block, false);
});

test('--allow-read-post lets only matching POST urls through, never PUT/PATCH/DELETE', () => {
  const allow = [/\/api\/search$/];
  assert.equal(shouldBlockRequest({ method: 'POST', url: 'https://app.test/api/search' }, { allowReadPost: allow }).block, false);
  assert.equal(shouldBlockRequest({ method: 'POST', url: 'https://app.test/api/save' }, { allowReadPost: allow }).block, true);
  assert.equal(shouldBlockRequest({ method: 'PUT', url: 'https://app.test/api/search' }, { allowReadPost: allow }).block, true);
  assert.equal(shouldBlockRequest({ method: 'DELETE', url: 'https://app.test/api/search' }, { allowReadPost: allow }).block, true);
});

// ---- out must be outside the repo ----

test('isInsideRepo: root, children and nested paths are inside; siblings and parents are not', () => {
  const root = path.join(os.tmpdir(), 'ux-fake-repo');
  assert.equal(isInsideRepo(root, [root]), true);
  assert.equal(isInsideRepo(path.join(root, 'docs', 'evidence'), [root]), true);
  assert.equal(isInsideRepo(`${root}-other`, [root]), false);
  assert.equal(isInsideRepo(os.tmpdir(), [root]), false);
  assert.equal(isInsideRepo(path.join(root, '..', 'elsewhere'), [root]), false);
});

test('assertOutsideRepos refuses an out directory inside the plugin or an explicit root', () => {
  assert.throws(() => assertOutsideRepos(path.join(ROOT, 'evidence'), { detectGit: false }), /inside a git repository/);
  const fake = mkdtempSync(path.join(os.tmpdir(), 'ux-root-'));
  try {
    assert.throws(() => assertOutsideRepos(path.join(fake, 'out'), { roots: [fake], detectGit: false }), HarnessError);
    assert.doesNotThrow(() => assertOutsideRepos(path.join(os.tmpdir(), `ux-fine-${process.pid}`), { roots: [fake], detectGit: false }));
  } finally {
    rmSync(fake, { recursive: true, force: true });
  }
});

test('CLI refuses --out inside the repo (exit 2) and accepts a dry run outside it', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'ux-cli-'));
  try {
    const steps = path.join(tmp, 'steps.json');
    writeFileSync(steps, JSON.stringify([{ action: 'click', target: 'Save' }]));
    const bad = spawnSync('node', [HARNESS, 'run', '--url', 'http://localhost:3000/', '--steps', steps, '--out', path.join(ROOT, 'evidence'), '--dry-run'], { encoding: 'utf8' });
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /inside a git repository/);
    const ok = execFileSync('node', [HARNESS, 'run', '--url', 'http://localhost:3000/', '--steps', steps, '--out', path.join(tmp, 'evidence'), '--dry-run', '--max-steps', '3'], { encoding: 'utf8' });
    const parsed = JSON.parse(ok);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.maxSteps, 3);
    assert.equal(parsed.steps, 1);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// ---- steps parsing ----

test('parseSteps accepts every action and normalizes values', () => {
  const steps = parseSteps([
    { action: 'goto', value: 'http://localhost:3000/' },
    { action: 'click', target: 'Save' },
    { action: 'click', target: 'button:Save', value: 'double' },
    { action: 'type', target: 'textbox:Customer', value: 'acme' },
    { action: 'press', value: 'Enter' },
    { action: 'select', target: 'Status', value: 'Open' },
    { action: 'wait', value: '500' },
    { action: 'wait', target: 'Results', value: 30000 },
    { action: 'back' },
    { action: 'snapshot', value: 'after' },
  ]);
  assert.equal(steps.length, 10);
  assert.equal(steps[6].value, 500);
  assert.equal(steps[2].value, 'double');
});

test('parseSteps accepts a JSON string and the {steps:[...]} wrapper', () => {
  assert.equal(parseSteps('[{"action":"back"}]').length, 1);
  assert.equal(parseSteps({ steps: [{ action: 'back' }] }).length, 1);
});

test('parseSteps rejects unknown actions, bad shapes and missing fields', () => {
  assert.throws(() => parseSteps('not json'), /valid JSON/);
  assert.throws(() => parseSteps({ nope: 1 }), /array/);
  assert.throws(() => parseSteps([{ action: 'hover', target: 'x' }]), /unknown action/);
  assert.throws(() => parseSteps([{ action: 'click' }]), /target/);
  assert.throws(() => parseSteps([{ action: 'type', target: 'Name' }]), /value/);
  assert.throws(() => parseSteps([{ action: 'goto' }]), /url/);
  assert.throws(() => parseSteps([{ action: 'press' }]), /key/);
  assert.throws(() => parseSteps([{ action: 'wait' }]), /wait needs/);
  assert.throws(() => parseSteps([{ action: 'click', target: 'x', value: 'triple' }]), /double/);
});

test('targets are visible text or role:name; DOM selectors are rejected', () => {
  assert.deepEqual(parseTarget('Save'), { kind: 'text', name: 'Save' });
  assert.deepEqual(parseTarget('button:Save changes'), { kind: 'role', role: 'button', name: 'Save changes' });
  assert.deepEqual(parseTarget('Total: 10'), { kind: 'text', name: 'Total: 10' });
  for (const bad of ['#save', '.btn-primary', '//div[1]', 'css=div', 'xpath=//a', 'div > span', '[data-x]', 'data-testid-save', '', '   ']) {
    assert.throws(() => parseTarget(bad), HarnessError, JSON.stringify(bad));
  }
});

test('no direct URL: goto only to the initial URL unless --allow-goto', () => {
  const start = 'https://app.test/reports?tab=a';
  assert.equal(checkGoto(start, start, false).ok, true);
  assert.equal(checkGoto('https://app.test/admin', start, false).ok, false);
  assert.equal(checkGoto('https://other.test/reports?tab=a', start, false).ok, false);
  assert.equal(checkGoto('https://app.test/admin', start, true).ok, true);
});

// ---- argument parsing ----

test('parseArgs collects repeated --allow-read-post regexes and boolean flags', () => {
  const o = parseArgs(['run', '--url', 'u', '--steps', 's', '--out', 'o', '--allow-read-post', 'search$', '--allow-read-post', '/graphql/read', '--allow-goto', '--max-steps', '9']);
  assert.equal(o.allowReadPost.length, 2);
  assert.ok(o.allowReadPost[0].test('/api/search'));
  assert.equal(o.allowGoto, true);
  assert.equal(o.maxSteps, '9');
  assert.throws(() => parseArgs(['run', '--bogus']), /unknown flag/);
  assert.throws(() => parseArgs(['run', '--allow-read-post', '(']), /regex/);
  assert.throws(() => parseArgs(['run', '--url']), /needs a value/);
});

test('parseViewport', () => {
  assert.deepEqual(parseViewport('1280x800'), { width: 1280, height: 800 });
  assert.throws(() => parseViewport('wide'), /viewport/);
});

// ---- optional Playwright ----

test('loadPlaywright fails with a clear exit code 3 message when the package is absent', async () => {
  await assert.rejects(
    () => loadPlaywright({ RICHER_UX_PLAYWRIGHT: path.join(os.tmpdir(), 'definitely-not-here') }),
    (e) => e instanceof HarnessError && e.code === 3 && /optional peer/.test(e.message),
  );
});

// ---- contrast math used by collect.mjs ----

test('contrast math matches known WCAG values', () => {
  assert.equal(Math.round(contrastRatio([0, 0, 0], [255, 255, 255])), 21);
  assert.equal(contrastRatio([255, 255, 255], [255, 255, 255]), 1);
  assert.ok(Math.abs(contrastRatio([119, 119, 119], [255, 255, 255]) - 4.48) < 0.05);
  assert.deepEqual(blend([0, 0, 0, 0.5], [255, 255, 255]), [128, 128, 128]);
  assert.equal(isLargeText(24, 400), true);
  assert.equal(isLargeText(19, 700), true);
  assert.equal(isLargeText(16, 700), false);
  assert.equal(requiredRatio(16, 400), 4.5);
  assert.equal(requiredRatio(24, 400), 3);
});

test('evaluateContrast flags low-contrast text and skips image backgrounds', () => {
  const r = evaluateContrast([
    { el: 'p.ok', fg: [0, 0, 0, 1], chain: [[255, 255, 255, 1]], bgImage: false, size: 16, weight: '400' },
    { el: 'span.pale', fg: [150, 150, 150, 1], chain: [[255, 255, 255, 1]], bgImage: false, size: 16, weight: '400' },
    { el: 'h1.hero', fg: [150, 150, 150, 1], chain: [], bgImage: true, size: 32, weight: '700' },
  ]);
  assert.equal(r.checked, 2);
  assert.equal(r.skipped, 1);
  assert.equal(r.failing.length, 1);
  assert.equal(r.failing[0].el, 'span.pale');
});
