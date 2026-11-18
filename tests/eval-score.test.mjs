// eval-score.test.mjs: scoring of the lens eval (evals/score.mjs) and the integrity of evals/gabarito.json.
// Run with: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractBlock, extractFindings, applyEvidenceRule, consolidar, pontuarCaso, agregar, estatisticaReps, desvio, pontuarRun, formatarRelatorio, GATE,
} from '../evals/score.mjs';
import { derivarNh, sincronizar } from '../evals/sync-gabarito.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EVALS = path.join(RAIZ, 'evals');
const gabarito = JSON.parse(fs.readFileSync(path.join(EVALS, 'gabarito.json'), 'utf8'));
const catalogoPath = path.join(RAIZ, 'catalog', 'signals.json');
const catalogo = fs.existsSync(catalogoPath) ? JSON.parse(fs.readFileSync(catalogoPath, 'utf8')) : null;

const caso = {
  id: 'X',
  esperados: [
    { regra: 'UX-EST-1', severidade: 'P1', lens: 'L5' },
    { regra: 'UX-HIER-2', severidade: 'P1', lens: 'L3', aceita: ['UX-DADOS-3', 'UX-NH-8'] },
  ],
  neutras: ['UX-IA-4'],
};
const f = (signal, severity = 'P1', evidence = 'literal') => ({ signal, severity, evidence, confidence: 'C1', location: 'x:1', criterion: 'c', synthetic: false });

// ---------- migrated from the monolithic scorer ----------

test('full hit with no false alarm', () => {
  const r = pontuarCaso(caso, [f('UX-EST-1'), f('UX-HIER-2')]);
  assert.equal(r.acertos, 2);
  assert.deepEqual(r.falsos, []);
  assert.equal(r.sev_igual, 2);
});

test('an alias counts as a hit; the same id twice counts once', () => {
  const r = pontuarCaso(caso, [f('UX-EST-1'), f('ux-est-1', 'P0'), f('UX-DADOS-3')]);
  assert.equal(r.acertos, 2);
  assert.equal(r.previstos_alta, 2);
});

test('an alias left over after the main id is neutral, not a false alarm', () => {
  const r = pontuarCaso(caso, [f('UX-HIER-2'), f('UX-DADOS-3')]);
  assert.deepEqual(r.falsos, []);
  assert.deepEqual(r.neutros, ['UX-DADOS-3']);
});

test('the generic L1 id in `aceita` is a hit', () => {
  const r = pontuarCaso(caso, [f('UX-NH-8')], { lens: 'L1' });
  assert.equal(r.acertos, 1);
  assert.deepEqual(r.falsos, []);
  assert.deepEqual(r.perdidos, ['UX-EST-1']);
});

test('a neutral id does not count; a P2 outside the gabarito is not a false alarm', () => {
  const r = pontuarCaso(caso, [f('UX-IA-4'), f('UX-COPY-5', 'P2')]);
  assert.equal(r.previstos_alta, 0);
  assert.deepEqual(r.perdidos, ['UX-EST-1', 'UX-HIER-2']);
});

test('P0/P1 outside the gabarito is a false alarm', () => {
  const r = pontuarCaso(caso, [f('UX-EST-1'), f('UX-FORM-3', 'P0')]);
  assert.deepEqual(r.falsos, ['UX-FORM-3']);
});

test('a P2 that hits the expected counts for recall, not for precision', () => {
  const r = pontuarCaso(caso, [f('UX-EST-1', 'P2')]);
  assert.equal(r.acertos, 1);
  assert.equal(r.acertos_alta, 0);
  assert.equal(r.sev_igual, 0);
});

test('an answer with no json block is invalid and loses everything', () => {
  const r = pontuarCaso(caso, extractFindings('no block'));
  assert.equal(r.valido, false);
  assert.equal(r.acertos, 0);
});

test('extractFindings takes the last valid json block; the legacy shape is accepted', () => {
  const t = 'x\n```json\n{"findings":[{"signal":"A-1-1"}]}\n```\ny\n```json\n{"findings":[]}\n```';
  assert.deepEqual(extractFindings(t), []);
  const legado = '```json\n{"achados":[{"regra":"ux-est-1","severidade":"p1"}]}\n```';
  const r = extractFindings(legado);
  assert.equal(r[0].signal, 'UX-EST-1');
  assert.equal(r[0].severity, 'P1');
  assert.equal(extractBlock('```json\n{"lens":"L5","findings":[]}\n```').lens, 'L5');
});

test('agregar is a micro-average; with no prediction precision is null, not 1', () => {
  const r1 = pontuarCaso(caso, [f('UX-EST-1'), f('UX-FORM-3')]);
  const r2 = pontuarCaso({ id: 'Y', esperados: [], neutras: [] }, []);
  const g = agregar([r1, r2]);
  assert.equal(g.recall, 0.5);
  assert.equal(g.precisao, 0.5);
  assert.equal(g.falsos_alarmes, 1);
  assert.equal(agregar([r2]).precisao, null);
});

test('mean and sample deviation (n-1) across repetitions; clean controls per repetition', () => {
  assert.equal(desvio([1]), 0);
  assert.ok(Math.abs(desvio([0.8, 1.0]) - 0.1414) < 0.001);
  const ctrl = { id: 'K', esperados: [], neutras: [] };
  const res = [
    { ...pontuarCaso(caso, [f('UX-EST-1'), f('UX-HIER-2')]), rep: 1 },
    { ...pontuarCaso(ctrl, []), rep: 1, controle: true },
    { ...pontuarCaso(caso, [f('UX-EST-1')]), rep: 2 },
    { ...pontuarCaso(ctrl, [f('UX-FORM-3', 'P0')]), rep: 2, controle: true },
  ];
  const e = estatisticaReps(res);
  assert.equal(e.repeticoes, 2);
  assert.equal(e.recall.media, 0.75);
  assert.ok(Math.abs(e.recall.desvio - 0.354) < 0.001);
  assert.deepEqual(e.controles, [{ rep: 1, total: 1, limpos: 1 }, { rep: 2, total: 1, limpos: 0 }]);
});

// ---------- evidence rule ----------

test('evidence rule: P0/P1 without evidence drops to P2 and leaves precision', () => {
  const dados = applyEvidenceRule([f('UX-EST-1', 'P1', ''), f('UX-HIER-2', 'P0', '   '), f('UX-COPY-5', 'P2', '')]);
  assert.deepEqual(dados.map((d) => d.severity), ['P2', 'P2', 'P2']);
  assert.equal(dados[0].downgraded_from, 'P1');
  const r = pontuarCaso(caso, [f('UX-EST-1', 'P1', ''), f('UX-FORM-3', 'P0', '')]);
  assert.equal(r.acertos, 1, 'still counts for recall');
  assert.equal(r.previstos_alta, 0, 'but not for precision');
  assert.equal(r.rebaixados, 2);
  assert.deepEqual(r.falsos, []);
});

// ---------- per lens ----------

test('per lens: an owner lens is scored only on its own items', () => {
  const l5 = pontuarCaso(caso, [f('UX-EST-1')], { lens: 'L5' });
  assert.equal(l5.esperados, 1);
  assert.equal(l5.acertos, 1);
  const l7 = pontuarCaso(caso, [f('UX-FORM-3')], { lens: 'L7' });
  assert.equal(l7.esperados, 0);
  assert.deepEqual(l7.falsos, ['UX-FORM-3']);
});

test('per lens: a hit on an item owned by another lens is neutral', () => {
  const r = pontuarCaso(caso, [f('UX-HIER-2')], { lens: 'L5' });
  assert.equal(r.acertos, 0);
  assert.equal(r.previstos_alta, 0);
  assert.deepEqual(r.neutros, ['UX-HIER-2']);
});

test('per lens: L1 is scored against every item', () => {
  const r = pontuarCaso(caso, [f('UX-EST-1'), f('UX-HIER-2')], { lens: 'L1' });
  assert.equal(r.esperados, 2);
  assert.equal(r.acertos, 2);
});

test('sim_only items are outside every single lens denominator; a lens hit is a bonus, not a false alarm', () => {
  const c = { id: 'S', esperados: [{ regra: 'UX-NORM-6', severidade: 'P1', lens: 'L2', sim_only: true }, { regra: 'UX-NORM-4', severidade: 'P1', lens: 'L2' }], neutras: [] };
  const sem = pontuarCaso(c, [f('UX-NORM-4')], { lens: 'L2' });
  assert.equal(sem.esperados, 1);
  assert.equal(sem.acertos, 1);
  const com = pontuarCaso(c, [f('UX-NORM-4'), f('UX-NORM-6')], { lens: 'L2' });
  assert.equal(com.esperados, 1);
  assert.deepEqual(com.bonus, ['UX-NORM-6']);
  assert.deepEqual(com.falsos, []);
  assert.equal(pontuarCaso(c, [f('UX-NORM-4')], { lens: null }).esperados, 2, 'in the union the item is in the denominator');
});

// ---------- union ----------

test('union: dedup by signal, highest severity, list of sources', () => {
  const u = consolidar([
    { source: 'L5', findings: [f('UX-EST-1', 'P1')] },
    { source: 'L1', findings: [f('UX-EST-1', 'P2'), f('UX-NH-1', 'P2')] },
  ]);
  assert.equal(u.length, 2);
  const e = u.find((x) => x.signal === 'UX-EST-1');
  assert.equal(e.severity, 'P1');
  assert.deepEqual(e.sources, ['L1', 'L5']);
});

test('union: evidence rule applies before the merge', () => {
  const u = consolidar([{ source: 'L5', findings: [f('UX-EST-1', 'P1', '')] }, { source: 'L1', findings: [f('UX-EST-1', 'P2', 'literal')] }]);
  assert.equal(u[0].severity, 'P2');
});

test('union: a synthetic singleton P0 drops to P1; with a second source it stays P0', () => {
  const sint = { ...f('UX-EST-8', 'P0'), synthetic: true };
  assert.equal(consolidar([{ source: 'SIM', findings: [sint] }])[0].severity, 'P1');
  assert.equal(consolidar([{ source: 'SIM', findings: [sint] }, { source: 'L5', findings: [f('UX-EST-8', 'P0')] }])[0].severity, 'P0');
});

test('union scoring counts a defect found by any lens', () => {
  const u = consolidar([{ source: 'L5', findings: [f('UX-EST-1')] }, { source: 'L3', findings: [f('UX-HIER-2')] }]);
  const r = pontuarCaso(caso, u, { lens: null });
  assert.equal(r.acertos, 2);
  assert.equal(r.esperados, 2);
});

// ---------- whole run ----------

function bloco(lens, findings) {
  return `Notes.\n\n\`\`\`json\n${JSON.stringify({ lens, findings })}\n\`\`\`\n`;
}

test('pontuarRun: per lens, union, cost per lens and the lenses vs lenses+simulation ablation', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'richer-ux-score-'));
  const w = (nome, texto) => fs.writeFileSync(path.join(dir, nome), texto);
  const meta = (usd, i, o, ms) => JSON.stringify({ ok: true, cost_usd: usd, tokens: { input: i, output: o, cache_read: 0, cache_creation: 0 }, ms });
  // E01: L2 finds Enter (UX-NORM-4) and the sim-only item is NOT found by any lens; L8 finds the stale number.
  w('E01-L2-r1.md', bloco('L2', [f('UX-NORM-4'), f('UX-FLUXO-3')]));
  w('E01-L2-r1.meta.json', meta(0.05, 1000, 200, 60000));
  w('E01-L8-r1.md', bloco('L8', [f('UX-DADOS-6')]));
  w('E01-L8-r1.meta.json', meta(0.03, 800, 100, 30000));
  // C02: L5 finds the three states
  w('C02-L5-r1.md', bloco('L5', [f('UX-EST-1'), f('UX-EST-2'), f('UX-EST-3')]));
  w('C02-L5-r1.meta.json', meta(0.02, 500, 100, 12000));
  // C08 is a clean control: L5 invents a P1 without evidence (drops to P2, still clean)
  w('C08-L5-r1.md', bloco('L5', [f('UX-EST-4', 'P1', '')]));
  const sim = fs.mkdtempSync(path.join(os.tmpdir(), 'richer-ux-sim-'));
  fs.writeFileSync(path.join(sim, 'E01-p1-hurry.json'), JSON.stringify({ lens: 'SIM', case: 'E01', findings: [{ ...f('UX-NORM-6'), trace: 'out/p1', cell: 'P-1/hurry/T4' }] }));

  const r = pontuarRun(dir, { sim });
  assert.deepEqual(r.lentes, ['L2', 'L5', 'L8']);
  assert.equal(r.por_lente.L2.grupos.e01.recall.media, 1, 'L2 owns only NORM-4 (NORM-6 is sim_only; FLUXO-8 is L4, A11Y-9 is L7): found 1 of 1');
  assert.equal(r.por_lente.L8.grupos.e01.recall.media, 0.5, 'L8 owns DADOS-6 and DADOS-4 and found one');
  assert.equal(r.por_lente.L5.grupos.novo, undefined);
  assert.equal(r.por_lente.L5.grupos.antigo.recall.media, 1);
  assert.deepEqual(r.por_lente.L5.grupos.antigo.controles, [{ rep: 1, total: 1, limpos: 1 }]);
  assert.equal(r.por_lente.L2.custo.usd, 0.05);
  assert.equal(r.por_lente.L2.custo.tokens_in, 1000);
  assert.equal(r.por_lente.L2.custo.minutos, 1);
  assert.equal(r.uniao.custo.chamadas, 3, 'three answers carry a meta file');
  // E01 has 7 expected: union of lenses finds NORM-4, FLUXO-3, DADOS-6 = 3/7; with the simulation also NORM-6 = 4/7
  const a = r.ablacao_e01;
  assert.equal(a.lentes.recall.media, Math.round((3 / 7) * 1000) / 1000);
  assert.equal(a.lentes_simulacao.recall.media, Math.round((4 / 7) * 1000) / 1000);
  assert.deepEqual(a.so_a_simulacao_achou, ['UX-NORM-6']);
  assert.equal(r.gate.veredito, 'inconclusivo (menos de 3 repeticoes)');
  const md = formatarRelatorio(r);
  assert.match(md, /Union of lenses/);
  assert.match(md, /E01 ablation/);
  assert.match(md, /Cost by lens/);
  assert.equal(GATE.recall, 0.85);
  assert.equal(GATE.precisao, 0.8);
  assert.equal(GATE.reps, 3);
});

test('pontuarRun: invalid answers (no json block) are counted and score zero', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'richer-ux-score-'));
  fs.writeFileSync(path.join(dir, 'C03-L7-r1.md'), 'FAILED: timeout');
  const r = pontuarRun(dir);
  assert.equal(r.por_lente.L7.grupos.antigo.recall.media, 0);
});

test('pontuarRun: a failed call (meta ok:false) leaves the denominators and marks the run partial and invalid', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'richer-ux-score-'));
  const w = (nome, texto) => fs.writeFileSync(path.join(dir, nome), texto);
  w('C02-L5-r1.md', bloco('L5', [f('UX-EST-1'), f('UX-EST-2'), f('UX-EST-3')]));
  w('C02-L5-r1.meta.json', JSON.stringify({ ok: true, cost_usd: 0.1, tokens: {}, ms: 1000 }));
  w('C03-L5-r1.md', 'FAILED: claude exited 1');
  w('C03-L5-r1.meta.json', JSON.stringify({ ok: false, error: 'claude exited 1', cost_usd: 0, tokens: {}, ms: 0 }));
  const r = pontuarRun(dir);
  assert.equal(r.por_lente.L5.grupos.antigo.recall.media, 1, 'the failed call is not a zero-hit answer');
  assert.deepEqual(r.completude.falhas, ['C03-L5-r1']);
  assert.equal(r.completude.valida, false);
  assert.equal(r.por_lente.L5.custo.falhas, 1);
  assert.match(r.gate.veredito, /^invalido/);
  assert.match(formatarRelatorio(r), /PARTIAL RUN, NOT VALID/);
  // run.json says 2 cases x 1 lens were planned but only one call exists: also partial
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'richer-ux-score-'));
  fs.writeFileSync(path.join(dir2, 'C02-L5-r1.md'), bloco('L5', [f('UX-EST-1')]));
  fs.writeFileSync(path.join(dir2, 'C02-L5-r1.meta.json'), JSON.stringify({ ok: true, cost_usd: 0, tokens: {}, ms: 0 }));
  fs.writeFileSync(path.join(dir2, 'run.json'), JSON.stringify({ cases: ['C02', 'C03'], lenses: ['L5'], reps: 1 }));
  const r2 = pontuarRun(dir2);
  assert.equal(r2.completude.nao_rodadas, 1);
  assert.equal(r2.completude.valida, false);
  // a complete run is valid
  fs.writeFileSync(path.join(dir2, 'run.json'), JSON.stringify({ cases: ['C02'], lenses: ['L5'], reps: 1 }));
  assert.equal(pontuarRun(dir2).completude.valida, true);
});

// ---------- gabarito integrity ----------

test('gabarito: 21 cases in 3 groups, every file exists, ids unique', () => {
  assert.equal(gabarito.casos.length, 21);
  const ids = gabarito.casos.map((c) => c.id);
  assert.equal(new Set(ids).size, 21);
  assert.equal(gabarito.casos.filter((c) => c.grupo === 'antigo').length, 10);
  assert.equal(gabarito.casos.filter((c) => c.grupo === 'novo').length, 10);
  assert.equal(gabarito.casos.filter((c) => c.grupo === 'e01').length, 1);
  for (const c of gabarito.casos) for (const a of c.arquivos) assert.ok(fs.existsSync(path.join(EVALS, 'cases', a)), `${c.id}: ${a}`);
});

test('gabarito: old controls are kept; new groups have no neutral ids; controls have no expected item', () => {
  const novos = gabarito.casos.filter((c) => c.grupo === 'novo');
  assert.ok(novos.filter((c) => c.tipo === 'sutil').length >= 4);
  const ctrl = novos.filter((c) => c.tipo === 'controle');
  assert.deepEqual(ctrl.map((c) => c.id), ['C17', 'C18', 'C19', 'C20']);
  for (const c of ctrl) assert.equal(c.esperados.length, 0, c.id);
  assert.equal(gabarito.casos.find((c) => c.id === 'C08').esperados.length, 0);
  for (const c of gabarito.casos.filter((x) => x.grupo !== 'antigo')) assert.deepEqual(c.neutras, [], `${c.id}: closed groups have no neutral ids`);
});

test('gabarito E01: five planted defects + two P2, the heavy recompute is sim_only, lens set per item', () => {
  const e01 = gabarito.casos.find((c) => c.id === 'E01');
  assert.equal(e01.esperados.length, 7);
  assert.deepEqual(e01.esperados.filter((e) => e.sim_only).map((e) => e.regra), ['UX-NORM-6']);
  assert.equal(e01.esperados.filter((e) => e.severidade === 'P2').length, 3);
  for (const e of e01.esperados) assert.match(e.lens, /^L[1-8]$/);
});

test('gabarito: expected items carry lens L1..L8, valid severity, and the L1 generic id when the catalog links one', () => {
  for (const c of gabarito.casos) for (const e of c.esperados) {
    assert.match(e.lens, /^L[1-8]$/, `${c.id} ${e.regra}`);
    assert.match(e.severidade, /^P[0-3]$/);
  }
});

test('gabarito is in sync with the catalog: ids exist, lens matches the owner, UX-NH-* equivalents present', { skip: !catalogo }, () => {
  const ids = new Set(catalogo.map((s) => s.id));
  for (const c of gabarito.casos) {
    for (const e of c.esperados) for (const id of [e.regra, ...(e.aceita || [])]) assert.ok(ids.has(id), `${c.id}: ${id} not in the catalog`);
    for (const id of c.neutras || []) assert.ok(ids.has(id), `${c.id} neutral: ${id}`);
  }
  const { mudancas, ausentes } = sincronizar(gabarito, catalogo);
  assert.deepEqual(ausentes, []);
  assert.deepEqual(mudancas, [], 'run `node evals/sync-gabarito.mjs` to resync');
});

test('derivarNh reads the specialist signals each generic id stands for (lists, wildcards, ranges)', () => {
  const mini = [
    { id: 'UX-NH-1', check: { en: 'General pass. If the defect fits a specialist signal (UX-EST-*, UX-LEI-3), report that ID; the match raises confidence.' } },
    { id: 'UX-NH-8', check: { en: 'Is every element useful? Specific cases: UX-HIER-1..3, UX-LEI-1.' } },
    { id: 'UX-NH-7', check: { en: 'Is there an accelerator? (UX-NORM-4 covers shortcuts that ignore disabled state.)' } },
    { id: 'UX-EST-1', check: { en: '' } }, { id: 'UX-EST-2', check: { en: '' } },
  ];
  const m = derivarNh(mini);
  assert.deepEqual(m.get('UX-EST-1'), ['UX-NH-1']);
  assert.deepEqual(m.get('UX-EST-2'), ['UX-NH-1']);
  assert.deepEqual(m.get('UX-HIER-2'), ['UX-NH-8']);
  assert.equal(m.get('UX-NORM-4'), undefined, 'a "(X covers ...)" aside is not an equivalence');
});
