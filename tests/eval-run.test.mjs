// eval-run.test.mjs: the eval runner (evals/run.mjs) builds one prompt per case x lens without calling any LLM.
// Uses the real agents and catalog when they exist; a minimal fixture root otherwise (and always for the CLI tests,
// so they stay deterministic). Run with: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  lerArgs, comEspera, jaFeita, montarPrompts, montarSystem, montarUser, sinaisDaLente, selecionarCasos, selecionarLentes, arquivoAgente,
} from '../evals/run.mjs';
import { LENSES } from '../evals/score.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EVALS = path.join(RAIZ, 'evals');
const gabarito = JSON.parse(fs.readFileSync(path.join(EVALS, 'gabarito.json'), 'utf8'));

const temReal = fs.existsSync(path.join(RAIZ, 'catalog', 'signals.json')) && LENSES.every((l) => arquivoAgente(l, RAIZ));

/** Minimal root: a catalog with two signals per lens (+ one journey signal) and eight tiny lens agents. */
function raizFixture() {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'richer-ux-root-'));
  fs.mkdirSync(path.join(raiz, 'catalog'));
  fs.mkdirSync(path.join(raiz, 'agents'));
  const sinais = [{ id: 'UX-PESQ-1', lens: 'journey', severity: 'P1' }];
  for (const l of LENSES) for (const n of [1, 2]) sinais.push({ id: `UX-T${l.slice(1)}-${n}`, lens: l, severity: 'P1' });
  const completo = sinais.map((s) => ({ ...s, title: { en: `Title ${s.id}`, 'pt-BR': `Titulo ${s.id}` }, check: { en: `Check ${s.id}`, 'pt-BR': `Verificar ${s.id}` }, fix: { en: 'Fix', 'pt-BR': 'Corrigir' }, evidence: { en: 'Evidence', 'pt-BR': 'Evidencia' } }));
  fs.writeFileSync(path.join(raiz, 'catalog', 'signals.json'), JSON.stringify(completo));
  for (const l of LENSES) fs.writeFileSync(path.join(raiz, 'agents', `ux-lens-${l.toLowerCase()}-fixture.md`), `---\nname: ux-lens-${l.toLowerCase()}-fixture\n---\nYou are lens ${l}. Body of the fixture agent.\n`);
  return raiz;
}

const raizDosTestes = temReal ? RAIZ : raizFixture();

test('lerArgs: flags and values', () => {
  const a = lerArgs(['--dry', '--max-usd', '1', '--lenses', 'L2,L5', '--lang', 'en']);
  assert.equal(a.dry, 'true');
  assert.equal(a['max-usd'], '1');
  assert.equal(a.lenses, 'L2,L5');
});

test('dry prompts: 8 lenses per case, 21 cases, no LLM involved', () => {
  const prompts = montarPrompts({ raiz: raizDosTestes, casos: gabarito.casos });
  assert.equal(prompts.length, 21 * 8);
  for (const c of gabarito.casos) {
    const dele = prompts.filter((p) => p.caso === c.id);
    assert.deepEqual(dele.map((p) => p.lens), LENSES, c.id);
    for (const p of dele) {
      assert.ok(p.system.length > 200, `${c.id} ${p.lens}: system too short`);
      assert.match(p.system, /Output contract/);
      assert.match(p.system, new RegExp(`"lens":"${p.lens}"`));
      assert.match(p.user, /line numbers|Screen description/);
    }
  }
});

test('each lens sees only its own signals; L1 sees the whole catalog except the pre-code journey signals', () => {
  const cat = JSON.parse(fs.readFileSync(path.join(raizDosTestes, 'catalog', 'signals.json'), 'utf8'));
  for (const l of LENSES.filter((x) => x !== 'L1')) {
    const sys = montarSystem(l, { raiz: raizDosTestes });
    for (const s of cat) {
      const aparece = sys.includes(`- ${s.id} [`);
      assert.equal(aparece, s.lens === l, `${l} vs ${s.id} (${s.lens})`);
    }
  }
  const l1 = montarSystem('L1', { raiz: raizDosTestes });
  for (const s of cat) assert.equal(l1.includes(`- ${s.id} [`), s.lens !== 'journey', `L1 vs ${s.id}`);
  assert.equal(sinaisDaLente(cat, 'L1').length, cat.filter((s) => s.lens !== 'journey').length);
});

test('the agent frontmatter is cut and --lang selects the catalog language', () => {
  const sys = montarSystem('L2', { raiz: raizDosTestes, lang: 'en' });
  assert.doesNotMatch(sys.slice(0, 20), /^---/);
  assert.match(sys, /English/);
  const pt = montarSystem('L2', { raiz: raizDosTestes, lang: 'pt-BR' });
  assert.match(pt, /Portuguese/);
});

test('the user prompt numbers the lines and includes every file of a multi-file case', () => {
  const e01 = gabarito.casos.find((c) => c.id === 'E01');
  const u = montarUser(e01, path.join(EVALS, 'cases'));
  for (const a of e01.arquivos) assert.ok(u.includes(path.basename(a)), a);
  assert.match(u, /\n {2}1 {2}'use client';/);
  const md = montarUser(gabarito.casos.find((c) => c.id === 'C10'), path.join(EVALS, 'cases'));
  assert.match(md, /Screen description/);
});

test('selection: --cases, --group and --lenses; an unknown lens is rejected', () => {
  assert.deepEqual(selecionarCasos(gabarito, { cases: 'C01,E01' }).map((c) => c.id), ['C01', 'E01']);
  assert.equal(selecionarCasos(gabarito, { group: 'novo' }).length, 10);
  assert.deepEqual(selecionarLentes({ lenses: 'L2,l5' }), ['L2', 'L5']);
  assert.throws(() => selecionarLentes({ lenses: 'L9' }), /unknown lens/);
  assert.equal(montarPrompts({ raiz: raizDosTestes, casos: selecionarCasos(gabarito, { cases: 'C01,E01' }), lenses: ['L2', 'L5'] }).length, 4);
});

function rodar(args) {
  return spawnSync(process.execPath, [path.join(EVALS, 'run.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, ANTHROPIC_API_KEY: '', CLAUDE_BIN: '' } });
}

test('CLI --dry --max-usd 1 lists 21 x 8 prompts, writes them to --out and spends nothing', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'richer-ux-dry-'));
  const r = rodar(['--dry', '--max-usd', '1', '--root', raizDosTestes, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /21 cases x 8 lenses = 168 prompts/);
  assert.equal(r.stdout.split('\n').filter((l) => /^\| (C\d\d|E01) \| L[1-8] \|/.test(l)).length, 168);
  assert.equal(fs.readdirSync(out).filter((f) => f.startsWith('system-')).length, 8);
  assert.equal(fs.readdirSync(out).filter((f) => f.startsWith('user-')).length, 21);
});

test('CLI --dry with --lenses/--cases/--lang narrows the list', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'richer-ux-dry-'));
  const r = rodar(['--dry', '--lenses', 'L2,L5', '--cases', 'C02,E01', '--lang', 'en', '--root', raizDosTestes, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /2 cases x 2 lenses = 4 prompts/);
  assert.match(r.stdout, /lang en/);
});

test('CLI without --max-usd refuses to call the LLM (exit 2)', () => {
  const r = rodar(['--root', raizDosTestes, '--cases', 'C01', '--lenses', 'L5']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /--max-usd/);
});

test('CLI --score re-scores a saved run without any LLM', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'richer-ux-rescore-'));
  fs.writeFileSync(path.join(dir, 'C03-L7-r1.md'), 'ok\n```json\n{"lens":"L7","findings":[{"signal":"UX-A11Y-2","severity":"P0","confidence":"C3","location":"C03:6","evidence":"text-gray-300","criterion":"c","synthetic":false}]}\n```');
  const r = rodar(['--score', dir]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Lens L7/);
  assert.ok(fs.existsSync(path.join(dir, 'score.json')));
  assert.ok(fs.existsSync(path.join(dir, 'score.md')));
});

test('E01 fixture app: serves the page, the fast route, and the heavy route that ends in 502 after the first call', async () => {
  const { spawn } = await import('node:child_process');
  const port = 47000 + (process.pid % 900);
  const srv = spawn(process.execPath, [path.join(EVALS, 'fixtures', 'e01-app', 'server.mjs'), '--port', String(port), '--recompute-ms', '50', '--fail-after', '1'], { stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await new Promise((res, rej) => { srv.stdout.on('data', (d) => /listening/.test(String(d)) && res()); srv.on('error', rej); setTimeout(() => rej(new Error('server did not start')), 5000); });
    const base = `http://localhost:${port}`;
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Balance reconciliation/);
    assert.equal((await fetch(`${base}/app.js`)).status, 200);
    const docs = await (await fetch(`${base}/api/documents?status=open`)).json();
    assert.ok(docs.length > 0);
    assert.equal((await fetch(`${base}/api/customers?status=open`)).status, 200);
    assert.equal((await fetch(`${base}/api/customers?status=all`)).status, 502);
    assert.equal((await fetch(`${base}/..%2f..%2fserver.mjs`)).status, 404);
    assert.equal((await fetch(`${base}/api/customers`, { method: 'POST' })).status, 405);
    const log = await (await fetch(`${base}/api/calls`)).json();
    assert.equal(log.heavy_calls, 2);
    await fetch(`${base}/api/reset`);
    assert.equal((await (await fetch(`${base}/api/calls`)).json()).calls.length, 0);
  } finally { srv.kill(); }
});

test('full run against a mock Messages API: one answer + meta per call, cost and tokens recorded, scored, budget respected', async () => {
  const http = await import('node:http');
  const { spawn } = await import('node:child_process');
  const resposta = 'Notes.\n```json\n{"lens":"L7","findings":[{"signal":"UX-A11Y-2","severity":"P0","confidence":"C3","location":"C03:6","evidence":"text-gray-300","criterion":"c","synthetic":false}]}\n```';
  let chamadas = 0;
  const srv = http.createServer((req, res) => {
    chamadas++;
    req.resume();
    req.on('end', () => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ content: [{ type: 'text', text: resposta }], usage: { input_tokens: 1000000, output_tokens: 100000 } }));
    });
  });
  await new Promise((r) => srv.listen(0, r));
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'richer-ux-mock-'));
  const env = { ...process.env, ANTHROPIC_API_KEY: 'test-key', ANTHROPIC_BASE_URL: `http://localhost:${srv.address().port}` };
  // each call costs 1M in x 3 + 0.1M out x 15 = US$ 4.50, so a US$ 5 cap lets the 2nd call run and stops the 3rd
  const r = await new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join(EVALS, 'run.mjs'), '--max-usd', '5', '--root', raizDosTestes, '--cases', 'C03,C09,C11', '--lenses', 'L7', '--out', out], { env });
    let so = '', se = '';
    p.stdout.on('data', (d) => { so += d; }); p.stderr.on('data', (d) => { se += d; });
    p.on('close', (code) => resolve({ code, so, se }));
  });
  srv.close();
  assert.equal(r.code, 0, r.se);
  assert.equal(chamadas, 2);
  assert.match(r.se, /budget of US\$ 5 reached/);
  const meta = JSON.parse(fs.readFileSync(path.join(out, 'C03-L7-r1.meta.json'), 'utf8'));
  assert.equal(meta.ok, true);
  assert.equal(meta.tokens.input, 1000000);
  assert.equal(meta.tokens.output, 100000);
  assert.equal(Math.round(meta.cost_usd * 100) / 100, 4.5);
  assert.equal(meta.cost_estimated, true);
  assert.ok(fs.existsSync(path.join(out, 'C09-L7-r1.md')));
  assert.ok(!fs.existsSync(path.join(out, 'C11-L7-r1.md')));
  const run = JSON.parse(fs.readFileSync(path.join(out, 'run.json'), 'utf8'));
  assert.equal(run.skipped_calls, 1);
  const score = JSON.parse(fs.readFileSync(path.join(out, 'score.json'), 'utf8'));
  assert.equal(score.por_lente.L7.custo.chamadas, 2);
  assert.equal(score.por_lente.L7.custo.tokens_in, 2000000);
});

test('comEspera: retries with a growing wait and gives up after the limit', async () => {
  const esperas = [];
  let n = 0;
  const v = await comEspera(async () => { if (++n < 3) throw new Error('claude exited 1'); return 'ok'; }, { tentativas: 5, esperaS: 10, dormir: async (ms) => { esperas.push(ms / 1000); } });
  assert.equal(v, 'ok');
  assert.deepEqual(esperas, [10, 20]);
  const e2 = [];
  await assert.rejects(comEspera(async () => { throw new Error('down'); }, { tentativas: 2, esperaS: 100, dormir: async (ms) => { e2.push(ms / 1000); } }), /down/);
  assert.deepEqual(e2, [100, 200]);
  const e3 = [];
  await assert.rejects(comEspera(async () => { throw new Error('x'); }, { tentativas: 6, esperaS: 300, dormir: async (ms) => { e3.push(ms / 1000); } }));
  assert.ok(Math.max(...e3) <= 600, 'wait is capped at 10 minutes');
});

test('jaFeita: only a meta with ok:true plus the answer file counts as done (resume)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'richer-ux-resume-'));
  fs.writeFileSync(path.join(dir, 'C01-L1-r1.md'), 'answer');
  fs.writeFileSync(path.join(dir, 'C01-L1-r1.meta.json'), JSON.stringify({ ok: true, cost_usd: 0.1 }));
  fs.writeFileSync(path.join(dir, 'C01-L2-r1.md'), 'FAILED: x');
  fs.writeFileSync(path.join(dir, 'C01-L2-r1.meta.json'), JSON.stringify({ ok: false }));
  fs.writeFileSync(path.join(dir, 'C01-L3-r1.meta.json'), JSON.stringify({ ok: true }));
  assert.equal(jaFeita(dir, 'C01-L1-r1').cost_usd, 0.1);
  assert.equal(jaFeita(dir, 'C01-L2-r1'), null);
  assert.equal(jaFeita(dir, 'C01-L3-r1'), null, 'no answer file');
  assert.equal(jaFeita(dir, 'C99-L1-r1'), null);
});
