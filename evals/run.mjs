#!/usr/bin/env node
// run.mjs: runs every lens (L1..L8) over every eval case and scores the answers. Zero dependencies.
//
// Usage:
//   node evals/run.mjs --dry --max-usd 1                    # builds the prompts, prints them, no LLM, no spend
//   node evals/run.mjs --max-usd 6                          # all cases x all 8 lenses, 1 repetition, sequential
//   node evals/run.mjs --max-usd 3 --lenses L2,L5 --cases C02,E01 --reps 3
//   node evals/run.mjs --max-usd 3 --group novo --lang en --model claude-sonnet-4-6
//   node evals/run.mjs --max-usd 6 --out <folder> --resume       # redo only the calls without a valid answer
//   node evals/run.mjs --score evals/runs/<folder> [--sim <dir>]   # re-score a saved run, no LLM
//
// For each case x lens the system prompt is: the lens agent body (frontmatter cut) + the catalog signals of that lens
// (L1, the generalist, gets the whole catalog except the pre-code `journey` signals) + the output contract. The user
// prompt is the case with line numbers. There are no tools and no files: everything the lens needs is in the prompt.
//
// Backend, in this order: ANTHROPIC_API_KEY (Messages API) or `claude -p` headless (no tools, MCP or settings).
// Memory: calls are sequential; with RICHER_UX_MIN_MEM_GB (default 0.8) the runner waits for free memory before
// opening the next `claude -p`.
// Output: evals/runs/<timestamp>/ (git-ignored): <case>-<lens>-r<rep>.md (the answer), <case>-<lens>-r<rep>.meta.json
// (cost, tokens, time per call), run.json, score.json and score.md.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { LENSES, pontuarRun, gravarRelatorio } from './score.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ_PADRAO = path.resolve(AQUI, '..');
export const MODELO_PADRAO = 'claude-sonnet-4-6';
const LANGS = { 'pt-BR': 'Brazilian Portuguese (pt-BR)', en: 'English' };

// ---------- args ----------
export function lerArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const k = argv[i].slice(2);
    const prox = argv[i + 1];
    if (prox !== undefined && !prox.startsWith('--')) { out[k] = prox; i++; } else out[k] = 'true';
  }
  return out;
}

// ---------- prompt building ----------
export function carregarCatalogo(raiz = RAIZ_PADRAO) {
  return JSON.parse(fs.readFileSync(path.join(raiz, 'catalog', 'signals.json'), 'utf8'));
}

export function arquivoAgente(lens, raiz = RAIZ_PADRAO) {
  const dir = path.join(raiz, 'agents');
  const achado = fs.existsSync(dir) ? fs.readdirSync(dir).find((f) => f.startsWith(`ux-lens-${lens.toLowerCase()}-`) && f.endsWith('.md')) : null;
  return achado ? path.join(dir, achado) : null;
}

const L = (obj, lang) => (obj && (obj[lang] ?? obj.en)) || '';

/** Signals shown to a lens: its own, or (L1) the whole catalog except the pre-code `journey` signals. */
export function sinaisDaLente(catalogo, lens) {
  return catalogo.filter((s) => (lens === 'L1' ? s.lens !== 'journey' : s.lens === lens));
}

export function formatarSinais(sinais, lang) {
  return sinais.map((s) => {
    const partes = [`- ${s.id} [${s.severity}] ${L(s.title, lang)}`, `  Check: ${L(s.check, lang)}`, `  Fix: ${L(s.fix, lang)}`, `  Evidence required: ${L(s.evidence, lang)}`];
    if (s.wcag) partes.push(`  WCAG: ${s.wcag}`);
    return partes.join('\n');
  }).join('\n');
}

export function contratoDeSaida(lens, lang) {
  return [
    '## Output contract (read last, follow exactly)',
    '',
    `Write the Markdown part of your answer in ${LANGS[lang] || LANGS['pt-BR']}. Machine keys and enum values stay in English.`,
    'Report only defects you can point at in the target below. Use only signal ids from the catalog above. Never invent an id.',
    'If you find nothing for your lens, say so and return an empty findings list.',
    '',
    'End the answer with exactly ONE fenced json block and nothing after it:',
    '',
    '```json',
    `{"lens":"${lens}","findings":[{"signal":"UX-EST-1","severity":"P1","confidence":"C1","location":"file:line or screen/element","evidence":"literal quote or measured value","criterion":"Given/When/Then, short","synthetic":false}]}`,
    '```',
    '',
    'Severity P0..P3, objective: P0 = (a) the main task cannot be completed, (b) the screen induces a business error with money, tax or an irreversible action, (c) work is lost or destroyed without confirmation or undo, (d) a state that lies (endless loading, invented progress, success shown on a failure), (e) a WCAG level A block for people in the audience. P1 = the task completes but with high friction, risk of error or hidden cost. P2 = lesser friction or avoidable cognitive load. P3 = polish.',
    'Confidence C1..C4: C1 single synthetic or single-pass finding, C2 reproduced in two or more lenses/runs, C3 measured or deterministic, C4 confirmed by a real user. In this harness you read code or a description only, so use C1 or C3 (C3 when the code or text proves it, such as a literal value or a missing branch).',
    'Evidence rule: a P0 or P1 with an empty `evidence` field is downgraded to P2 by the scorer. Quote the literal text, line or value. `synthetic` is false: you are not simulating users.',
  ].join('\n');
}

export function montarSystem(lens, { raiz = RAIZ_PADRAO, lang = 'pt-BR', catalogo = null } = {}) {
  const ficheiro = arquivoAgente(lens, raiz);
  if (!ficheiro) throw new Error(`agent file for ${lens} not found in ${path.join(raiz, 'agents')}`);
  const agente = fs.readFileSync(ficheiro, 'utf8').replace(/^---[\s\S]*?---\s*/, '').trimEnd();
  const sinais = sinaisDaLente(catalogo || carregarCatalogo(raiz), lens);
  return [
    agente,
    '',
    '## Eval harness context',
    'There are no tools and no files: the signal catalog and the target are in this conversation. Any instruction above to read the catalog or other files is already satisfied by the text below; do not try to read anything. Do not run linters or',
    'open anything. The design system of the project is not available; assume imported components (`@/components/...`)',
    'follow it and judge by how the code uses them.',
    '',
    `## Signal catalog for ${lens}`,
    lens === 'L1' ? 'You are the generalist: the whole catalog is yours. Prefer the specific signal when the defect fits one; use the generic UX-NH-* id when it does not.' : 'These are the signals you own. Do not report signals that are not listed here.',
    '',
    formatarSinais(sinais, lang),
    '',
    contratoDeSaida(lens, lang),
  ].join('\n');
}

const numerar = (texto) => texto.split('\n').map((l, i) => `${String(i + 1).padStart(3)}  ${l}`).join('\n');

export function montarUser(caso, casosDir) {
  const arqs = caso.arquivos || [caso.arquivo];
  const blocos = arqs.map((a) => {
    const texto = fs.readFileSync(path.join(casosDir, a), 'utf8');
    const ext = path.extname(a).slice(1);
    if (ext === 'md') return `Screen description (\`${path.basename(a)}\`):\n\n\`\`\`text\n${texto}\n\`\`\``;
    return `File \`${path.basename(a)}\` (line numbers on the left):\n\n\`\`\`${ext}\n${numerar(texto)}\n\`\`\``;
  });
  return [`Review the target below with your lens. Case ${caso.id}.`, '', ...blocos].join('\n');
}

/** Every prompt of a run: one per case x lens. */
export function montarPrompts({ raiz = RAIZ_PADRAO, evalsDir = AQUI, casos, lenses = LENSES, lang = 'pt-BR' }) {
  const catalogo = carregarCatalogo(raiz);
  const casosDir = path.join(evalsDir, 'cases');
  const systems = Object.fromEntries(lenses.map((l) => [l, montarSystem(l, { raiz, lang, catalogo })]));
  return casos.flatMap((c) => {
    const user = montarUser(c, casosDir);
    return lenses.map((l) => ({ caso: c.id, lens: l, system: systems[l], user }));
  });
}

// ---------- backend ----------
function acharClaude() {
  if (process.env.CLAUDE_BIN && fs.existsSync(process.env.CLAUDE_BIN)) return process.env.CLAUDE_BIN;
  const cands = [
    path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'),
    path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude'),
    '/usr/local/bin/claude', '/opt/homebrew/bin/claude',
  ];
  return cands.find((c) => c && fs.existsSync(c)) || null;
}

async function esperarMemoria() {
  const piso = Number(process.env.RICHER_UX_MIN_MEM_GB ?? 0.8);
  while (piso && os.freemem() / 2 ** 30 < piso) {
    console.error(`[mem] ${(os.freemem() / 2 ** 30).toFixed(2)} GB free < ${piso} GB: waiting 30 s`);
    await new Promise((r) => setTimeout(r, 30000));
  }
}

// Estimated US$ per million tokens when the backend does not report a cost (Messages API). Override with
// RICHER_UX_PRICE_IN / RICHER_UX_PRICE_OUT.
function preco(modelo) {
  const pin = Number(process.env.RICHER_UX_PRICE_IN), pout = Number(process.env.RICHER_UX_PRICE_OUT);
  if (pin > 0 && pout > 0) return [pin, pout];
  if (/opus/.test(modelo)) return [15, 75];
  if (/haiku/.test(modelo)) return [1, 5];
  return [3, 15];
}

async function chamarAPI(system, prompt, modelo) {
  const ini = Date.now();
  const base = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/+$/, '');
  const r = await fetch(`${base}/v1/messages`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: modelo, max_tokens: 6000, system, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!r.ok) throw new Error(`API ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const j = await r.json();
  const u = j.usage || {};
  const tokens = { input: u.input_tokens || 0, output: u.output_tokens || 0, cache_read: u.cache_read_input_tokens || 0, cache_creation: u.cache_creation_input_tokens || 0 };
  const [pin, pout] = preco(modelo);
  return { texto: j.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'), cost_usd: (tokens.input * pin + tokens.output * pout) / 1e6, cost_estimated: true, tokens, ms: Date.now() - ini, backend: 'api' };
}

async function chamarCLI(system, prompt, modelo) {
  await esperarMemoria();
  const ini = Date.now();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'richer-ux-'));
  const sp = path.join(tmp, 'system.md');
  fs.writeFileSync(sp, system, 'utf8');
  const argv = ['-p', '--model', modelo, '--system-prompt-file', sp, '--tools', '', '--strict-mcp-config',
    '--no-session-persistence', '--setting-sources', '', '--exclude-dynamic-system-prompt-sections', '--output-format', 'json'];
  return await new Promise((resolve, reject) => {
    const p = spawn(acharClaude(), argv, { cwd: tmp, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let out = '', err = '';
    const t = setTimeout(() => { p.kill(); reject(new Error('timeout 300s')); }, 300000);
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('close', (code) => {
      clearTimeout(t);
      fs.rmSync(tmp, { recursive: true, force: true });
      if (code !== 0 || !out.trim()) return reject(new Error(`claude exited ${code}: ${err.slice(0, 300)}`));
      let res; try { const j = JSON.parse(out); res = Array.isArray(j) ? j.filter((e) => e && e.type === 'result').at(-1) : j; } catch { res = null; }
      if (!res || res.is_error || typeof res.result !== 'string') return reject(new Error('claude returned no result: ' + out.slice(0, 200)));
      const u = res.usage || {};
      resolve({
        texto: res.result, cost_usd: res.total_cost_usd || 0, cost_estimated: false, ms: res.duration_ms || Date.now() - ini, backend: 'claude-cli',
        tokens: { input: u.input_tokens || 0, output: u.output_tokens || 0, cache_read: u.cache_read_input_tokens || 0, cache_creation: u.cache_creation_input_tokens || 0 },
      });
    });
    p.stdin.end(prompt, 'utf8');
  });
}

/**
 * Runs `fn` and retries on failure with a growing wait (usage limits and network drops last minutes, not seconds).
 * Env: RICHER_UX_RETRIES (extra attempts, default 5), RICHER_UX_RETRY_WAIT_S (first wait, default 60, doubles up to 600).
 */
export async function comEspera(fn, { tentativas = Number(process.env.RICHER_UX_RETRIES ?? 5), esperaS = Number(process.env.RICHER_UX_RETRY_WAIT_S ?? 60), dormir = (ms) => new Promise((r) => setTimeout(r, ms)), log = () => {} } = {}) {
  let ultimo;
  for (let i = 0; i <= tentativas; i++) {
    try { return await fn(); } catch (e) {
      ultimo = e;
      if (i === tentativas) break;
      const seg = Math.min(600, esperaS * 2 ** i);
      log(`attempt ${i + 1} failed (${String(e.message).slice(0, 120)}); waiting ${seg} s`);
      await dormir(seg * 1000);
    }
  }
  throw ultimo;
}

export async function chamar(system, prompt, modelo) {
  return comEspera(() => (process.env.ANTHROPIC_API_KEY ? chamarAPI(system, prompt, modelo) : chamarCLI(system, prompt, modelo)), { log: (m) => console.error(`[retry] ${m}`) });
}

/** Resume: the call already has a valid answer (meta ok:true plus the answer file) in the output folder. */
export function jaFeita(saida, rotulo) {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(saida, `${rotulo}.meta.json`), 'utf8'));
    return m.ok === true && fs.existsSync(path.join(saida, `${rotulo}.md`)) ? m : null;
  } catch { return null; }
}

// ---------- selection ----------
export function selecionarCasos(gabarito, args) {
  let casos = gabarito.casos;
  if (args.group) casos = casos.filter((c) => (c.grupo || 'antigo') === args.group);
  if (args.cases) { const sel = args.cases.split(','); casos = casos.filter((c) => sel.includes(c.id)); }
  return casos;
}

export function selecionarLentes(args) {
  if (!args.lenses) return LENSES;
  const sel = args.lenses.split(',').map((s) => s.trim().toUpperCase());
  const ruins = sel.filter((l) => !LENSES.includes(l));
  if (ruins.length) throw new Error(`unknown lens: ${ruins.join(', ')} (use ${LENSES.join(',')})`);
  return sel;
}

// ---------- main ----------
async function main() {
  const args = lerArgs(process.argv.slice(2));
  const raiz = args.root ? path.resolve(args.root) : RAIZ_PADRAO;
  const evalsDir = AQUI;
  const lang = args.lang || 'pt-BR';
  if (!LANGS[lang]) { console.error(`--lang must be pt-BR or en`); process.exit(2); }
  const modelo = args.model || MODELO_PADRAO;
  const reps = Number(args.reps || 1);

  if (args.score) {
    const dir = path.resolve(args.score);
    const r = pontuarRun(dir, { sim: args.sim ? path.resolve(args.sim) : null, evidenceRule: args['no-evidence-rule'] === undefined });
    console.log(gravarRelatorio(dir, r));
    return;
  }

  const gabarito = JSON.parse(fs.readFileSync(path.join(evalsDir, 'gabarito.json'), 'utf8'));
  const casos = selecionarCasos(gabarito, args);
  const lenses = selecionarLentes(args);
  if (!casos.length) { console.error('no case selected'); process.exit(2); }
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const saida = path.resolve(args.out || path.join(evalsDir, 'runs', args.dry ? `${ts}-dry` : ts));

  const prompts = montarPrompts({ raiz, evalsDir, casos, lenses, lang });

  if (args.dry) {
    fs.mkdirSync(saida, { recursive: true });
    for (const l of lenses) fs.writeFileSync(path.join(saida, `system-${l}.md`), prompts.find((p) => p.lens === l).system, 'utf8');
    for (const c of casos) fs.writeFileSync(path.join(saida, `user-${c.id}.md`), prompts.find((p) => p.caso === c.id).user, 'utf8');
    const t = (s) => Math.round(s.length / 3.5);
    console.log(`dry run: ${casos.length} cases x ${lenses.length} lenses = ${prompts.length} prompts · model ${modelo} · lang ${lang} · no LLM called`);
    console.log('| Case | Lens | System (chars, ~tokens) | User (chars, ~tokens) |');
    console.log('|---|---|---|---|');
    for (const p of prompts) console.log(`| ${p.caso} | ${p.lens} | ${p.system.length} (~${t(p.system)}) | ${p.user.length} (~${t(p.user)}) |`);
    const total = prompts.reduce((s, p) => s + t(p.system) + t(p.user), 0);
    console.log(`\ninput per repetition: ~${total} tokens over ${prompts.length} calls · prompts written to ${saida}`);
    return;
  }

  const maxUsd = Number(args['max-usd']);
  if (!(maxUsd > 0)) { console.error('--max-usd <dollars> is required to call the LLM (example: --max-usd 6). Use --dry to build the prompts without spending.'); process.exit(2); }
  if (!process.env.ANTHROPIC_API_KEY && !acharClaude()) { console.error('No backend available: set ANTHROPIC_API_KEY or install the claude CLI.'); process.exit(2); }

  fs.mkdirSync(saida, { recursive: true });
  const retomar = args.resume !== undefined;
  const LIMITE_SEGUIDAS = Number(process.env.RICHER_UX_MAX_CONSECUTIVE_FAILS ?? 3);
  let custo = 0, puladas = 0, seguidas = 0, interrompida = false;
  const total = prompts.length * reps;
  let n = 0;
  for (let rep = 1; rep <= reps; rep++) {
    for (const p of prompts) {
      n++;
      const rotulo = `${p.caso}-${p.lens}-r${rep}`;
      if (interrompida) { puladas++; continue; }
      const feita = retomar ? jaFeita(saida, rotulo) : null;
      if (feita) { custo += feita.cost_usd || 0; console.error(`[${n}/${total}] ${rotulo}: already done (resume), US$ ${(feita.cost_usd || 0).toFixed(4)} counted`); continue; }
      if (custo >= maxUsd) { puladas++; console.error(`[${n}/${total}] ${rotulo}: budget of US$ ${maxUsd} reached; not run`); continue; }
      const meta = { case: p.caso, lens: p.lens, rep, model: modelo, lang, started: new Date().toISOString() };
      try {
        const r = await chamar(p.system, p.user, modelo);
        custo += r.cost_usd;
        fs.writeFileSync(path.join(saida, `${rotulo}.md`), r.texto, 'utf8');
        Object.assign(meta, { ok: true, backend: r.backend, cost_usd: r.cost_usd, cost_estimated: r.cost_estimated, tokens: r.tokens, ms: r.ms });
        seguidas = 0;
        console.error(`[${n}/${total}] ${rotulo}: ok in ${Math.round(r.ms / 1000)} s · US$ ${r.cost_usd.toFixed(4)} · total US$ ${custo.toFixed(2)}`);
      } catch (e) {
        fs.writeFileSync(path.join(saida, `${rotulo}.md`), `FAILED: ${e.message}`, 'utf8');
        Object.assign(meta, { ok: false, error: e.message, cost_usd: 0, tokens: { input: 0, output: 0, cache_read: 0, cache_creation: 0 }, ms: 0 });
        console.error(`[${n}/${total}] ${rotulo}: failed: ${e.message}`);
        if (++seguidas >= LIMITE_SEGUIDAS) { interrompida = true; console.error(`${seguidas} failed calls in a row: the backend is unavailable. Stopping; rerun with --resume --out <same folder> when it is back.`); }
      }
      fs.writeFileSync(path.join(saida, `${rotulo}.meta.json`), JSON.stringify(meta, null, 2));
    }
  }
  fs.writeFileSync(path.join(saida, 'run.json'), JSON.stringify({ model: modelo, lang, reps, cases: casos.map((c) => c.id), lenses, max_usd: maxUsd, cost_usd: custo, skipped_calls: puladas, aborted: interrompida, finished: new Date().toISOString() }, null, 2));
  const r = pontuarRun(saida, { sim: args.sim ? path.resolve(args.sim) : null });
  console.log(gravarRelatorio(saida, r));
  console.log(`\nfolder: ${saida} · cost US$ ${custo.toFixed(2)}${puladas ? ` · ${puladas} call(s) skipped by the budget` : ''}`);
}

if (process.argv[1] && /run\.mjs$/.test(process.argv[1].replace(/\\/g, '/'))) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
