#!/usr/bin/env node
// Fixture app for case E01 (customer balance reconciliation): Node http server + static HTML/JS, zero dependencies.
// It reproduces the planted behaviour of evals/cases/E01-customer-reconciliation so a simulation can drive it
// through the replay harness. All data is synthetic.
//
//   node evals/fixtures/e01-app/server.mjs --port 4791 [--recompute-ms 6000] [--fail-after 1] [--fail never|always|after]
//
// - GET /api/documents           fast (200 ms)
// - GET /api/customers           the heavy roll-up: waits --recompute-ms (default 6000, a notional ~30 s in the scenario),
//                                then answers 200 for the first --fail-after calls and 502 afterwards
//                                (--fail never = always 200, --fail always = always 502)
// - GET /api/customers/:id/documents   fast
// - GET /api/calls               log of every API call (path, query, start, end, status, aborted) for the trace
// - GET /api/reset               clears the call log and the counters (a GET so a read-only harness can use it)
// The server keeps working after the client aborts a request, like the scenario it models.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(AQUI, 'public');

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const PORT = Number(arg('port', process.env.PORT || 4791));
const RECOMPUTE_MS = Number(arg('recompute-ms', 6000));
const FAIL = arg('fail', 'after');
const FAIL_AFTER = Number(arg('fail-after', 1));
const FAST_MS = Number(arg('fast-ms', 200));

// ---------- synthetic data ----------
const BRANCHES = ['north', 'south'];
const STATUSES = ['open', 'settled'];
const CUSTOMERS = Array.from({ length: 12 }, (_, i) => ({ id: `c${i + 1}`, name: `Customer ${String(i + 1).padStart(2, '0')}` }));
const DOCUMENTS = [];
for (let i = 0; i < 90; i++) {
  const c = CUSTOMERS[(i * 7) % CUSTOMERS.length];
  const invoiced = 1000 + ((i * 373) % 9000);
  const credited = (i * 211) % 3000;
  const status = STATUSES[i % 5 === 0 ? 1 : 0];
  DOCUMENTS.push({
    id: `d${i + 1}`, number: `DOC-${String(1000 + i)}`, customerId: c.id, customer: c.name,
    branch: BRANCHES[i % 2], status, invoiced, credited,
    open: status === 'settled' ? 0 : invoiced - credited - ((i * 37) % 400),
  });
}

function scope(q) {
  const status = q.get('status') || 'open';
  const branch = q.get('branch') || 'all';
  const reference = (q.get('reference') || '').toLowerCase();
  return DOCUMENTS.filter((d) => (status === 'all' || d.status === status) && (branch === 'all' || d.branch === branch)
    && (!reference || d.number.toLowerCase().includes(reference) || d.customer.toLowerCase().includes(reference)));
}

function rollup(q) {
  const by = new Map();
  for (const d of scope(q)) {
    const e = by.get(d.customerId) || { id: d.customerId, name: d.customer, documentCount: 0, totals: { invoiced: 0, credited: 0, open: 0 } };
    e.documentCount++;
    e.totals.invoiced += d.invoiced; e.totals.credited += d.credited; e.totals.open += d.open;
    by.set(d.customerId, e);
  }
  return [...by.values()].sort((a, b) => b.totals.open - a.totals.open);
}

// ---------- server ----------
let calls = [];
let heavyCount = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method !== 'GET') return send(res, 405, { error: 'read-only fixture' });
  const p = url.pathname;

  if (p.startsWith('/api/') && p !== '/api/calls' && p !== '/api/reset') {
    const entry = { path: p, query: Object.fromEntries(url.searchParams), start: new Date().toISOString(), end: null, status: null, aborted: false };
    calls.push(entry);
    res.on('close', () => { if (!res.writableFinished) entry.aborted = true; });
    const finish = (code, body) => { entry.end = new Date().toISOString(); entry.status = code; if (!res.destroyed) send(res, code, body); };
    if (p === '/api/documents') { await sleep(FAST_MS); return finish(200, scope(url.searchParams)); }
    if (p === '/api/customers') {
      const n = ++heavyCount;
      await sleep(RECOMPUTE_MS);
      const fail = FAIL === 'always' || (FAIL === 'after' && n > FAIL_AFTER);
      return fail ? finish(502, { error: 'computation timed out' }) : finish(200, rollup(url.searchParams));
    }
    const m = /^\/api\/customers\/([^/]+)\/documents$/.exec(p);
    if (m) { await sleep(FAST_MS); return finish(200, scope(url.searchParams).filter((d) => d.customerId === m[1])); }
    return finish(404, { error: 'not found' });
  }
  if (p === '/api/calls') return send(res, 200, { recompute_ms: RECOMPUTE_MS, fail: FAIL, fail_after: FAIL_AFTER, heavy_calls: heavyCount, calls });
  if (p === '/api/reset') { calls = []; heavyCount = 0; return send(res, 200, { ok: true }); }

  // static files, no path traversal
  const rel = p === '/' ? 'index.html' : decodeURIComponent(p).replace(/^\/+/, '');
  const file = path.resolve(PUBLIC, rel);
  if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, { error: 'not found' });
  return send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
});

server.listen(PORT, () => {
  console.log(`e01 fixture listening on http://localhost:${PORT}/ (recompute ${RECOMPUTE_MS} ms, fail=${FAIL}, fail-after=${FAIL_AFTER})`);
});
