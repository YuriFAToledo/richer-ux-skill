#!/usr/bin/env node
// Read-only browser harness for synthetic-user simulation.
//
//   node sim/playwright/harness.mjs run --url <u> --steps steps.json --out <dir outside any repo>
//        [--max-steps N] [--allow-read-post <regex>]... [--allow-goto] [--storage-state <file>]
//        [--viewport 1280x800] [--color-scheme light|dark] [--timeout ms] [--max-wait-ms ms]
//        [--full-page] [--headed] [--continue-on-error] [--repo-root <dir>]... [--dry-run]
//
// Stateless: every call replays the whole steps file in a fresh browser context. After each step it
// writes visible text, an aria snapshot, network calls (method, url, status, duration), timing and a
// screenshot into <out>/step-NN/. Playwright is an OPTIONAL peer dependency that is NOT installed by
// this package: set RICHER_UX_PLAYWRIGHT to the package directory, or make `playwright` importable.
//
// Safety rules enforced here (not by the agent's good manners):
//   - POST/PUT/PATCH/DELETE (and any non-safe method) are aborted at the network layer and logged.
//     --allow-read-post <regex> lets matching POST urls through (search/GraphQL style reads only).
//   - `goto` to a URL other than the initial one is refused unless --allow-goto (no direct URLs).
//   - --out inside any git repository (the target project, this plugin, --repo-root) is refused.
//   - Targets are visible text or role:name, never DOM selectors.

import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ACTIONS = ['goto', 'click', 'type', 'press', 'select', 'wait', 'back', 'snapshot'];
export const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
export const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
export const DEFAULT_MAX_STEPS = 25;
export const ROLES = [
  'button', 'link', 'textbox', 'checkbox', 'radio', 'combobox', 'tab', 'menuitem', 'option', 'switch',
  'searchbox', 'listbox', 'heading', 'row', 'cell', 'columnheader', 'dialog', 'img', 'slider', 'spinbutton',
];

export class HarnessError extends Error {
  constructor(message, code = 2) {
    super(message);
    this.name = 'HarnessError';
    this.code = code;
  }
}

// ---------- pure logic (unit-tested without a browser) ----------

export function isWriteMethod(method) {
  const m = String(method || '').toUpperCase();
  return WRITE_METHODS.has(m) || !SAFE_METHODS.has(m);
}

/** Decide whether a request must be aborted. Only POST can be re-allowed, and only by explicit regex. */
export function shouldBlockRequest({ method, url }, { allowReadPost = [] } = {}) {
  const m = String(method || '').toUpperCase();
  if (!isWriteMethod(m)) return { block: false, reason: 'read-method' };
  if (m === 'POST') {
    const hit = allowReadPost.find((re) => re.test(String(url || '')));
    if (hit) return { block: false, reason: `allow-read-post:${hit.source}` };
  }
  return { block: true, reason: `write-method:${m}` };
}

const SELECTOR_LIKE = /^(\/\/|#|\.|\[|>|[a-z-]+=)|>>|\s>\s|^<|\bdata-testid\b|\bnth=/i;

/** Target is visible text ("Save") or role:name ("button:Save"). Returns {kind, role?, name}. */
export function parseTarget(target) {
  if (typeof target !== 'string' || !target.trim()) {
    throw new HarnessError('target must be a non-empty string (visible text, or role:name)');
  }
  const t = target.trim();
  if (SELECTOR_LIKE.test(t)) {
    throw new HarnessError(`target looks like a DOM selector, which is not allowed: "${t}". Use visible text or role:name.`);
  }
  const m = /^([a-z]+):(.+)$/.exec(t);
  if (m && ROLES.includes(m[1])) return { kind: 'role', role: m[1], name: m[2].trim() };
  return { kind: 'text', name: t };
}

/** Validate a steps document. Accepts a JSON string, an array, or {steps:[...]}. */
export function parseSteps(input) {
  let doc = input;
  if (typeof input === 'string') {
    try {
      doc = JSON.parse(input);
    } catch (e) {
      throw new HarnessError(`steps is not valid JSON: ${e.message}`);
    }
  }
  const list = Array.isArray(doc) ? doc : doc && Array.isArray(doc.steps) ? doc.steps : null;
  if (!list) throw new HarnessError('steps must be a JSON array (or {"steps":[...]})');
  return list.map((raw, i) => {
    const where = `step ${i + 1}`;
    if (!raw || typeof raw !== 'object') throw new HarnessError(`${where}: must be an object`);
    const { action, target, value } = raw;
    if (!ACTIONS.includes(action)) {
      throw new HarnessError(`${where}: unknown action "${action}" (allowed: ${ACTIONS.join(', ')})`);
    }
    const step = { action };
    if (action === 'goto') {
      if (typeof value !== 'string' || !value.trim()) throw new HarnessError(`${where}: goto needs value = url`);
      step.value = value.trim();
    } else if (action === 'click') {
      parseTarget(target);
      step.target = target.trim();
      if (value !== undefined && value !== 'double') throw new HarnessError(`${where}: click value can only be "double"`);
      if (value) step.value = value;
    } else if (action === 'type' || action === 'select') {
      parseTarget(target);
      if (typeof value !== 'string') throw new HarnessError(`${where}: ${action} needs a string value`);
      step.target = target.trim();
      step.value = value;
    } else if (action === 'press') {
      if (typeof value !== 'string' || !value.trim()) throw new HarnessError(`${where}: press needs value = key name (Enter, Tab, Escape ...)`);
      step.value = value.trim();
    } else if (action === 'wait') {
      const hasMs = value !== undefined && value !== null;
      if (hasMs && !(Number.isFinite(Number(value)) && Number(value) >= 0)) throw new HarnessError(`${where}: wait value must be milliseconds`);
      if (!hasMs && !target) throw new HarnessError(`${where}: wait needs value (ms) and/or target (visible text to wait for)`);
      if (target) {
        parseTarget(target);
        step.target = target.trim();
      }
      if (hasMs) step.value = Number(value);
    } else if (action === 'snapshot') {
      if (typeof value === 'string') step.value = value;
    }
    if (typeof raw.note === 'string') step.note = raw.note.slice(0, 200);
    return step;
  });
}

function sameLocation(a, b) {
  try {
    const x = new URL(a);
    const y = new URL(b);
    return x.origin === y.origin && x.pathname === y.pathname && x.search === y.search;
  } catch {
    return false;
  }
}

/** "No direct URL": goto is only allowed to the initial URL unless --allow-goto. */
export function checkGoto(url, initialUrl, allowGoto) {
  if (allowGoto || sameLocation(url, initialUrl)) return { ok: true };
  return { ok: false, reason: `goto to "${url}" refused: only the initial URL is allowed (use --allow-goto to override)` };
}

function norm(p) {
  let r = path.resolve(p);
  try {
    if (existsSync(r)) r = realpathSync(r);
  } catch {
    // keep resolved path
  }
  return process.platform === 'win32' ? r.toLowerCase() : r;
}

function nearestExisting(p) {
  let cur = path.resolve(p);
  while (!existsSync(cur)) {
    const up = path.dirname(cur);
    if (up === cur) break;
    cur = up;
  }
  return cur;
}

/** True when dir is root or lies below any of the roots. */
export function isInsideRepo(dir, roots) {
  const d = norm(dir);
  return roots.filter(Boolean).some((root) => {
    const r = norm(root);
    const rel = path.relative(r, d);
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  });
}

export function gitToplevel(dir) {
  try {
    return execFileSync('git', ['-C', nearestExisting(dir), 'rev-parse', '--show-toplevel'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Refuse --out inside this plugin, the cwd repo, any --repo-root, or any git working tree. */
export function assertOutsideRepos(out, { roots = [], detectGit = true, cwd = process.cwd() } = {}) {
  const all = [...roots, PLUGIN_ROOT];
  if (detectGit) all.push(gitToplevel(cwd), gitToplevel(out));
  if (isInsideRepo(out, all)) {
    throw new HarnessError(
      `--out "${out}" is inside a git repository. Evidence (screenshots, page text, network) may contain real data and must be written outside any repo.`,
    );
  }
}

export function parseViewport(s) {
  const m = /^(\d{3,5})x(\d{3,5})$/.exec(String(s || ''));
  if (!m) throw new HarnessError(`--viewport must look like 1280x800 (got "${s}")`);
  return { width: Number(m[1]), height: Number(m[2]) };
}

const FLAGS_WITH_VALUE = new Set([
  'url', 'steps', 'out', 'max-steps', 'allow-read-post', 'storage-state', 'viewport', 'color-scheme',
  'timeout', 'max-wait-ms', 'repo-root',
]);
const FLAGS_BOOLEAN = new Set(['allow-goto', 'headed', 'continue-on-error', 'full-page', 'dry-run', 'help']);

export function parseArgs(argv) {
  const [command, ...rest] = argv;
  const opts = { command, allowReadPost: [], repoRoots: [] };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (!a.startsWith('--')) throw new HarnessError(`unexpected argument "${a}"`);
    const key = a.slice(2);
    if (FLAGS_BOOLEAN.has(key)) {
      opts[key.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = true;
    } else if (FLAGS_WITH_VALUE.has(key)) {
      const v = rest[++i];
      if (v === undefined || v.startsWith('--')) throw new HarnessError(`--${key} needs a value`);
      if (key === 'allow-read-post') {
        try {
          opts.allowReadPost.push(new RegExp(v));
        } catch (e) {
          throw new HarnessError(`--allow-read-post is not a valid regex: ${e.message}`);
        }
      } else if (key === 'repo-root') opts.repoRoots.push(v);
      else opts[key.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
    } else {
      throw new HarnessError(`unknown flag --${key}`);
    }
  }
  return opts;
}

export function resolveRunConfig(opts) {
  if (opts.command !== 'run') throw new HarnessError('usage: harness.mjs run --url <u> --steps <steps.json> --out <dir>');
  for (const k of ['url', 'steps', 'out']) {
    if (!opts[k]) throw new HarnessError(`--${k} is required`);
  }
  try {
    new URL(opts.url);
  } catch {
    throw new HarnessError(`--url is not a valid absolute URL: ${opts.url}`);
  }
  const maxSteps = opts.maxSteps === undefined ? DEFAULT_MAX_STEPS : Number(opts.maxSteps);
  if (!Number.isInteger(maxSteps) || maxSteps < 1) throw new HarnessError('--max-steps must be a positive integer');
  assertOutsideRepos(opts.out, { roots: opts.repoRoots });
  const stepsDoc = readFileSync(opts.steps, 'utf8');
  const steps = parseSteps(stepsDoc);
  return {
    url: opts.url,
    steps,
    out: path.resolve(opts.out),
    maxSteps,
    allowReadPost: opts.allowReadPost,
    allowGoto: Boolean(opts.allowGoto),
    storageState: opts.storageState,
    viewport: opts.viewport ? parseViewport(opts.viewport) : { width: 1280, height: 800 },
    colorScheme: opts.colorScheme || 'light',
    timeoutMs: Number(opts.timeout || 8000),
    maxWaitMs: Number(opts.maxWaitMs || 90000),
    fullPage: Boolean(opts.fullPage),
    headed: Boolean(opts.headed),
    continueOnError: Boolean(opts.continueOnError),
  };
}

// ---------- Playwright loading ----------

export async function loadPlaywright(env = process.env) {
  const tried = [];
  const pick = (mod) => (mod && mod.chromium ? mod : mod && mod.default && mod.default.chromium ? mod.default : null);
  if (env.RICHER_UX_PLAYWRIGHT) {
    try {
      const req = createRequire(import.meta.url);
      const mod = pick(req(path.resolve(env.RICHER_UX_PLAYWRIGHT)));
      if (mod) return mod;
      tried.push(`RICHER_UX_PLAYWRIGHT=${env.RICHER_UX_PLAYWRIGHT} (no chromium export)`);
    } catch (e) {
      tried.push(`RICHER_UX_PLAYWRIGHT=${env.RICHER_UX_PLAYWRIGHT} (${e.code || e.message})`);
    }
  }
  for (const name of ['playwright', 'playwright-core']) {
    try {
      const mod = pick(await import(name));
      if (mod) return mod;
    } catch (e) {
      tried.push(`${name} (${e.code || e.message})`);
    }
  }
  throw new HarnessError(
    `Playwright is not available. It is an optional peer dependency and is not installed by this package. Set RICHER_UX_PLAYWRIGHT to the package directory or install playwright where it can be imported. Tried: ${tried.join('; ')}`,
    3,
  );
}

// ---------- browser run ----------

const pad = (n) => String(n).padStart(2, '0');

async function resolveLocator(page, parsed) {
  if (parsed.kind === 'role') return page.getByRole(parsed.role, { name: parsed.name });
  const order = ['button', 'link', 'tab', 'menuitem', 'checkbox', 'radio', 'combobox', 'textbox', 'searchbox', 'option'];
  for (const role of order) {
    const loc = page.getByRole(role, { name: parsed.name });
    if ((await loc.count()) > 0) return loc;
  }
  for (const loc of [page.getByLabel(parsed.name), page.getByPlaceholder(parsed.name), page.getByText(parsed.name)]) {
    if ((await loc.count()) > 0) return loc;
  }
  return page.getByText(parsed.name);
}

async function settle(page, inflight, ms) {
  const end = Date.now() + ms;
  let quietSince = Date.now();
  while (Date.now() < end) {
    if (inflight.size > 0) quietSince = Date.now();
    else if (Date.now() - quietSince > 400) return;
    await page.waitForTimeout(100);
  }
}

export async function runReplay(cfg, playwright) {
  mkdirSync(cfg.out, { recursive: true });
  const browser = await playwright.chromium.launch({ headless: !cfg.headed });
  const ctxOpts = {
    viewport: cfg.viewport,
    colorScheme: cfg.colorScheme,
    serviceWorkers: 'block',
    acceptDownloads: false,
  };
  if (cfg.storageState) ctxOpts.storageState = cfg.storageState;
  const context = await browser.newContext(ctxOpts);
  const page = await context.newPage();
  page.setDefaultTimeout(cfg.timeoutMs);

  let net = [];
  const inflight = new Set();
  const consoleLog = [];
  const started = new Map();
  await context.route('**/*', async (route) => {
    const req = route.request();
    const decision = shouldBlockRequest({ method: req.method(), url: req.url() }, { allowReadPost: cfg.allowReadPost });
    if (decision.block) {
      net.push({ method: req.method(), url: req.url(), status: null, durationMs: 0, blocked: true, reason: decision.reason, resourceType: req.resourceType() });
      await route.abort('blockedbyclient');
    } else {
      await route.continue();
    }
  });
  page.on('request', (r) => {
    started.set(r, Date.now());
    inflight.add(r);
  });
  page.on('requestfinished', async (r) => {
    inflight.delete(r);
    let status = null;
    try {
      const resp = await r.response();
      status = resp ? resp.status() : null;
    } catch {
      status = null;
    }
    net.push({ method: r.method(), url: r.url(), status, durationMs: Date.now() - (started.get(r) || Date.now()), blocked: false, resourceType: r.resourceType() });
  });
  page.on('requestfailed', (r) => {
    inflight.delete(r);
    if (net.some((n) => n.blocked && n.url === r.url() && n.method === r.method())) return;
    net.push({ method: r.method(), url: r.url(), status: null, durationMs: Date.now() - (started.get(r) || Date.now()), blocked: false, failed: r.failure() ? r.failure().errorText : 'failed', resourceType: r.resourceType() });
  });
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') consoleLog.push({ type: m.type(), text: m.text().slice(0, 300) });
  });
  page.on('pageerror', (e) => consoleLog.push({ type: 'pageerror', text: String(e.message || e).slice(0, 300) }));

  const trace = {
    schema: 'richer-ux/harness-trace@1',
    url: cfg.url,
    colorScheme: cfg.colorScheme,
    viewport: cfg.viewport,
    maxSteps: cfg.maxSteps,
    allowGoto: cfg.allowGoto,
    allowReadPost: cfg.allowReadPost.map((r) => r.source),
    steps: [],
    truncated: false,
    stoppedAt: null,
  };

  async function capture(idx, step, result, t0, extra = {}) {
    const dir = path.join(cfg.out, `step-${pad(idx)}`);
    mkdirSync(dir, { recursive: true });
    const stepNet = net;
    net = [];
    let text = '';
    try {
      text = await page.evaluate(() => document.body && document.body.innerText);
    } catch {
      text = '';
    }
    writeFileSync(path.join(dir, 'visible-text.txt'), text || '', 'utf8');
    try {
      writeFileSync(path.join(dir, 'aria.yml'), await page.locator('body').ariaSnapshot(), 'utf8');
    } catch {
      // older Playwright: no aria snapshot; visible text is the main evidence
    }
    writeFileSync(path.join(dir, 'network.json'), JSON.stringify(stepNet, null, 2), 'utf8');
    let screenshot = null;
    try {
      screenshot = path.join(dir, 'screenshot.png');
      await page.screenshot({ path: screenshot, fullPage: cfg.fullPage });
    } catch {
      screenshot = null;
    }
    const entry = {
      index: idx,
      ...step,
      result,
      elapsedMs: Date.now() - t0,
      pageUrl: page.url(),
      title: await page.title().catch(() => ''),
      blockedWrites: stepNet.filter((n) => n.blocked).map((n) => `${n.method} ${n.url}`),
      requests: stepNet.length,
      slowestMs: stepNet.reduce((m, n) => Math.max(m, n.durationMs || 0), 0),
      failedRequests: stepNet.filter((n) => n.failed || (n.status && n.status >= 400)).map((n) => `${n.method} ${n.url} ${n.status ?? n.failed}`),
      inflightAtCapture: inflight.size,
      screenshot,
      ...extra,
    };
    writeFileSync(path.join(dir, 'step.json'), JSON.stringify(entry, null, 2), 'utf8');
    trace.steps.push(entry);
    writeFileSync(path.join(cfg.out, 'trace.json'), JSON.stringify({ ...trace, console: consoleLog }, null, 2), 'utf8');
    return entry;
  }

  try {
    // step 0: the initial URL, the only direct URL a persona ever gets
    let t0 = Date.now();
    try {
      await page.goto(cfg.url, { waitUntil: 'load', timeout: cfg.timeoutMs * 4 });
      await settle(page, inflight, 3000);
      await capture(0, { action: 'goto', value: cfg.url, note: 'initial page' }, 'ok', t0);
    } catch (e) {
      await capture(0, { action: 'goto', value: cfg.url }, 'error', t0, { error: String(e.message).split('\n')[0] });
      trace.stoppedAt = 0;
      throw e;
    }

    const budget = Math.min(cfg.steps.length, cfg.maxSteps);
    if (cfg.steps.length > cfg.maxSteps) trace.truncated = true;
    for (let i = 0; i < budget; i++) {
      const idx = i + 1;
      const step = cfg.steps[i];
      t0 = Date.now();
      let result = 'ok';
      const extra = {};
      try {
        if (step.action === 'goto') {
          const chk = checkGoto(step.value, cfg.url, cfg.allowGoto);
          if (!chk.ok) {
            result = 'refused';
            extra.error = chk.reason;
          } else {
            await page.goto(step.value, { waitUntil: 'load', timeout: cfg.timeoutMs * 4 });
          }
        } else if (step.action === 'back') {
          await page.goBack({ timeout: cfg.timeoutMs });
        } else if (step.action === 'press') {
          await page.keyboard.press(step.value);
        } else if (step.action === 'wait') {
          const ms = Math.min(step.value === undefined ? cfg.maxWaitMs : step.value, cfg.maxWaitMs);
          if (step.target) {
            const loc = await resolveLocator(page, parseTarget(step.target));
            try {
              await loc.first().waitFor({ state: 'visible', timeout: ms });
              extra.appeared = true;
            } catch {
              extra.appeared = false;
              result = 'timeout';
            }
          } else {
            await page.waitForTimeout(ms);
          }
        } else if (step.action !== 'snapshot') {
          const parsed = parseTarget(step.target);
          const loc = await resolveLocator(page, parsed);
          extra.matches = await loc.count();
          const first = loc.first();
          if (step.action === 'click') {
            if (step.value === 'double') await first.dblclick();
            else await first.click();
          } else if (step.action === 'type') {
            await first.click();
            await first.pressSequentially(step.value, { delay: 10 });
          } else if (step.action === 'select') {
            await first.selectOption({ label: step.value });
          }
        }
        if (result === 'ok' || result === 'timeout') await settle(page, inflight, 1500);
      } catch (e) {
        result = 'error';
        extra.error = String(e.message).split('\n')[0];
      }
      await capture(idx, step, result, t0, extra);
      if (result === 'refused' || (result === 'error' && !cfg.continueOnError)) {
        trace.stoppedAt = idx;
        break;
      }
    }
  } finally {
    trace.console = consoleLog;
    writeFileSync(path.join(cfg.out, 'trace.json'), JSON.stringify(trace, null, 2), 'utf8');
    writeFileSync(path.join(cfg.out, 'trace.md'), renderTraceMd(trace), 'utf8');
    await browser.close();
  }
  return trace;
}

export function renderTraceMd(trace) {
  const lines = [`# Harness trace`, '', `- url: ${trace.url}`, `- color scheme: ${trace.colorScheme}`, `- steps run: ${trace.steps.length - 1} of budget ${trace.maxSteps}${trace.truncated ? ' (step budget exhausted: steps beyond it were NOT run)' : ''}`];
  if (trace.stoppedAt !== null) lines.push(`- stopped at step ${trace.stoppedAt}`);
  lines.push('', '| # | action | target / value | result | ms | requests | slowest ms | blocked writes |', '|---|---|---|---|---|---|---|---|');
  for (const s of trace.steps) {
    const what = [s.target, s.value].filter((x) => x !== undefined && x !== '').join(' | ');
    lines.push(`| ${s.index} | ${s.action} | ${String(what).replace(/\|/g, '/')} | ${s.result}${s.error ? `: ${s.error}` : ''} | ${s.elapsedMs} | ${s.requests} | ${s.slowestMs} | ${s.blockedWrites.length ? s.blockedWrites.join('; ') : ''} |`);
  }
  if (trace.console && trace.console.length) {
    lines.push('', '## Console errors and warnings', ...trace.console.map((c) => `- ${c.type}: ${c.text}`));
  }
  return lines.join('\n') + '\n';
}

const HELP = `richer-ux read-only harness
usage: node sim/playwright/harness.mjs run --url <u> --steps steps.json --out <dir outside any repo> [options]
see sim/playwright/README.md`;

export async function main(argv = process.argv.slice(2)) {
  if (argv.length === 0 || argv.includes('--help')) {
    console.log(HELP);
    return 0;
  }
  try {
    const opts = parseArgs(argv);
    const cfg = resolveRunConfig(opts);
    if (opts.dryRun) {
      console.log(JSON.stringify({ ok: true, dryRun: true, url: cfg.url, out: cfg.out, steps: cfg.steps.length, maxSteps: cfg.maxSteps, allowGoto: cfg.allowGoto, allowReadPost: cfg.allowReadPost.map((r) => r.source) }, null, 2));
      return 0;
    }
    const playwright = await loadPlaywright();
    const trace = await runReplay(cfg, playwright);
    console.log(JSON.stringify({ ok: true, out: cfg.out, stepsRun: trace.steps.length - 1, truncated: trace.truncated, stoppedAt: trace.stoppedAt, trace: path.join(cfg.out, 'trace.md') }, null, 2));
    return trace.stoppedAt === null ? 0 : 1;
  } catch (e) {
    console.error(`harness: ${e.message}`);
    return e instanceof HarnessError ? e.code : 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().then((code) => process.exit(code));
}
