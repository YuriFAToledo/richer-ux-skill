#!/usr/bin/env node
// score.mjs: scores lens answers against evals/gabarito.json. Plain Node, zero dependencies.
//
// Usage:
//   node evals/score.mjs <runDir> [--sim <dir>]     # re-score a saved run without any LLM
//   node evals/score.mjs --score <runDir> [--sim <dir>] [--no-evidence-rule] [--json]
//
// Imported by evals/run.mjs and by tests/eval-score.test.mjs.
//
// Rules (also documented in evals/README.md):
// - Findings are read from the LAST valid ```json block of an answer: {"lens": "...", "findings": [...]}.
//   The legacy shape {"achados": [{"regra", "severidade"}]} is accepted too.
// - Evidence rule: a P0/P1 finding with an empty `evidence` field drops to P2 before anything is scored.
//   In the consolidated union, a P0 that is synthetic and reported by a single source drops to P1.
// - Matching is by signal id, deduplicated per answer (same id twice counts once, highest severity wins).
//   An expected item is found when the answer holds its `regra` or one of its `aceita` ids, at ANY severity.
// - Recall = found / expected. Precision = P0/P1 findings that matched / all P0/P1 findings. A P0/P1 whose id is
//   in `neutras`, or is an id of the gabarito left over after the defect was already matched, is neutral. P2/P3 are
//   outside precision.
// - Per lens: L1 (generalist, whole catalog) is scored against every expected item; L2..L8 only against the items
//   whose `lens` is theirs. A match on an item owned by ANOTHER lens is neutral for that lens (the union credits it).
//   Items flagged `sim_only` are outside every single lens denominator; a lens that finds one is recorded as a
//   `bonus` hit (not a false alarm, not in the recall numerator). In the union they ARE in the denominator, which
//   is what the lenses vs lenses+simulation ablation measures.
// - Groups come from the gabarito field `grupo` (antigo, novo, e01). Mean +- sample standard deviation (n-1)
//   over repetitions; one repetition gives deviation 0.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const LENSES = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8'];
export const GATE = { recall: 0.85, precisao: 0.8, reps: 3 };

const norm = (s) => String(s ?? '').trim().toUpperCase().replace(/[‐-―−]/g, '-');
const SEV_ALTA = new Set(['P0', 'P1']);
const rank = (sev) => (/^P[0-3]$/.test(sev) ? Number(sev[1]) : 9);
const r3 = (x) => (x === null || x === undefined ? null : Math.round(x * 1000) / 1000);

// ---------- reading answers ----------

/** Last valid ```json block with a `findings` (or legacy `achados`) array: {lens, findings}. Otherwise null. */
export function extractBlock(texto) {
  const blocos = [...String(texto ?? '').matchAll(/```json\s*([\s\S]*?)```/g)].map((m) => m[1]);
  for (const b of blocos.reverse()) {
    try {
      const j = JSON.parse(b);
      const lista = Array.isArray(j?.findings) ? j.findings : Array.isArray(j?.achados) ? j.achados : null;
      if (lista) return { lens: j.lens ?? null, findings: lista.map(normalizeFinding).filter((f) => f.signal) };
    } catch { /* try the previous block */ }
  }
  return null;
}

/** Findings of the last valid block, or null when the answer has none. */
export function extractFindings(texto) {
  return extractBlock(texto)?.findings ?? null;
}

function normalizeFinding(f) {
  return {
    signal: norm(f.signal ?? f.regra),
    severity: norm(f.severity ?? f.severidade),
    confidence: f.confidence ?? null,
    location: f.location ?? null,
    evidence: typeof (f.evidence ?? f.evidencia) === 'string' ? (f.evidence ?? f.evidencia) : '',
    criterion: f.criterion ?? null,
    synthetic: f.synthetic === true,
  };
}

// ---------- deterministic rules ----------

/** Evidence rule: P0/P1 without a non-empty evidence field becomes P2. */
export function applyEvidenceRule(findings) {
  return findings.map((f) => {
    if (SEV_ALTA.has(norm(f.severity)) && !String(f.evidence ?? '').trim()) {
      return { ...f, severity: 'P2', downgraded_from: norm(f.severity), downgrade_reason: 'no evidence' };
    }
    return f;
  });
}

/**
 * Deterministic union of several sources for one case: dedup by signal, highest severity, list of sources.
 * `fontes` = [{ source: 'L2' | 'SIM' | ..., findings: [...] }]. The evidence rule is applied to each finding first;
 * a P0 that is synthetic and has a single source then drops to P1.
 */
export function consolidar(fontes) {
  const porSinal = new Map();
  for (const fonte of fontes) {
    for (const f of applyEvidenceRule(fonte.findings ?? [])) {
      const chave = norm(f.signal);
      const ant = porSinal.get(chave);
      if (!ant) {
        porSinal.set(chave, { ...f, sources: new Set([fonte.source]), todosSinteticos: f.synthetic });
        continue;
      }
      ant.sources.add(fonte.source);
      ant.todosSinteticos = ant.todosSinteticos && f.synthetic;
      if (rank(f.severity) < rank(ant.severity)) {
        const fontes2 = ant.sources;
        Object.assign(ant, f, { sources: fontes2, todosSinteticos: ant.todosSinteticos });
      } else if (!ant.evidence && f.evidence) ant.evidence = f.evidence;
    }
  }
  return [...porSinal.values()].map((e) => {
    const out = { ...e, sources: [...e.sources].sort() };
    delete out.todosSinteticos;
    if (out.severity === 'P0' && e.todosSinteticos && out.sources.length === 1) {
      out.downgraded_from = 'P0';
      out.downgrade_reason = 'synthetic singleton';
      out.severity = 'P1';
    }
    return out;
  });
}

// ---------- scoring one case ----------

/**
 * @param caso     gabarito entry
 * @param findings normalized findings, or null when the answer has no valid block
 * @param opts.lens null = union (every item), 'L1' = every item but sim_only, 'L2'..'L8' = items owned by that lens
 */
export function pontuarCaso(caso, findings, opts = {}) {
  const lens = opts.lens ?? null;
  const todos = caso.esperados;
  const proprios = lens === null ? todos : todos.filter((e) => !e.sim_only && (lens === 'L1' || e.lens === lens));
  const bonus = lens === null ? [] : todos.filter((e) => e.sim_only);
  const outros = lens === null ? [] : todos.filter((e) => !proprios.includes(e) && !bonus.includes(e));
  const base = { id: caso.id, lens, esperados: proprios.length };
  if (!Array.isArray(findings)) {
    return { ...base, valido: false, acertos: 0, previstos_alta: 0, acertos_alta: 0, falsos: [], perdidos: proprios.map((e) => e.regra), neutros: [], bonus: [], sev_igual: 0, rebaixados: 0 };
  }
  const regrados = applyEvidenceRule(findings);
  const rebaixados = regrados.filter((f) => f.downgraded_from).length;
  const porId = new Map();
  for (const a of regrados) {
    const id = norm(a.signal), sev = norm(a.severity);
    if (!id) continue;
    const ant = porId.get(id);
    if (!ant || rank(sev) < rank(ant.sev)) porId.set(id, { id, sev });
  }
  const usados = new Set();
  const casar = (e) => [e.regra, ...(e.aceita || [])].map(norm).map((i) => porId.get(i)).find((p) => p && !usados.has(p.id));
  let acertos = 0, sevIgual = 0;
  const perdidos = [], bonusHits = [];
  for (const e of proprios) {
    const hit = casar(e);
    if (hit) { usados.add(hit.id); acertos++; if (hit.sev === norm(e.severidade)) sevIgual++; } else perdidos.push(e.regra);
  }
  const usadosBonus = new Set();
  for (const e of bonus) {
    const hit = casar(e);
    if (hit) { usados.add(hit.id); usadosBonus.add(hit.id); bonusHits.push(e.regra); }
  }
  const usadosOutros = new Set();
  for (const e of outros) {
    const hit = casar(e);
    if (hit) { usados.add(hit.id); usadosOutros.add(hit.id); }
  }
  const neutras = new Set([...(caso.neutras || []), ...todos.flatMap((e) => [e.regra, ...(e.aceita || [])])].map(norm));
  const falsos = [], neutros = [];
  let previstosAlta = 0, acertosAlta = 0;
  for (const p of porId.values()) {
    if (!SEV_ALTA.has(p.sev)) continue;
    if (usadosOutros.has(p.id)) { neutros.push(p.id); continue; }
    if (usados.has(p.id)) { previstosAlta++; acertosAlta++; continue; }
    if (neutras.has(p.id)) { neutros.push(p.id); continue; }
    previstosAlta++;
    falsos.push(p.id);
  }
  return { ...base, valido: true, acertos, previstos_alta: previstosAlta, acertos_alta: acertosAlta, falsos, perdidos, neutros, bonus: bonusHits, sev_igual: sevIgual, rebaixados };
}

/** Micro-average over cases: recall = hits/expected; precision = P0/P1 hits/P0/P1 findings. */
export function agregar(resultados) {
  const s = (k) => resultados.reduce((t, r) => t + r[k], 0);
  const esperados = s('esperados'), acertos = s('acertos'), prev = s('previstos_alta'), acAlta = s('acertos_alta');
  return {
    casos: resultados.length,
    invalidos: resultados.filter((r) => !r.valido).map((r) => r.id),
    esperados, acertos, previstos_alta: prev, falsos_alarmes: prev - acAlta,
    recall: esperados ? r3(acertos / esperados) : null,
    precisao: prev ? r3(acAlta / prev) : null,
    severidade_igual: acertos ? r3(s('sev_igual') / acertos) : null,
  };
}

const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
/** Sample standard deviation (n-1); one repetition gives 0. */
export const desvio = (xs) => {
  if (xs.length < 2) return 0;
  const m = media(xs);
  return Math.sqrt(xs.reduce((t, x) => t + (x - m) ** 2, 0) / (xs.length - 1));
};
const stat = (xs) => ({ media: r3(media(xs)), desvio: r3(desvio(xs)), por_rep: xs });

/**
 * Mean and deviation across repetitions. Each result carries `rep` (number). Every repetition is aggregated over the
 * cases in `ids` (or all) and the statistic is taken over the repetitions. A clean control is a case with no expected
 * item and no P0/P1 false alarm, counted per repetition.
 */
export function estatisticaReps(resultados, ids = null) {
  const sel = ids ? resultados.filter((r) => ids.includes(r.id)) : resultados;
  const porRep = new Map();
  for (const r of sel) {
    const n = Number(r.rep || 1);
    if (!porRep.has(n)) porRep.set(n, []);
    porRep.get(n).push(r);
  }
  const reps = [...porRep.entries()].sort((a, b) => a[0] - b[0]).map(([n, rs]) => ({ rep: n, ...agregar(rs), controles: rs.filter((r) => r.controle) }));
  const pega = (k) => reps.map((r) => r[k]).filter((x) => x !== null);
  return {
    repeticoes: reps.length,
    recall: stat(pega('recall')),
    precisao: stat(pega('precisao')),
    severidade_igual: stat(pega('severidade_igual')),
    controles: reps.map((r) => ({ rep: r.rep, total: r.controles.length, limpos: r.controles.filter((c) => c.valido && c.falsos.length === 0).length })),
  };
}

// ---------- reading a run folder ----------

const RE_RESP = /^(.+?)-(L[1-8])-r(\d+)\.md$/;

export function lerGabarito(arquivo = path.join(AQUI, 'gabarito.json')) {
  return JSON.parse(fs.readFileSync(arquivo, 'utf8'));
}

/** Answers of a run: [{ caso, lens, rep, texto, meta }] */
export function lerRun(dir) {
  const out = [];
  for (const f of fs.readdirSync(dir).sort()) {
    const m = RE_RESP.exec(f);
    if (!m) continue;
    const metaPath = path.join(dir, f.replace(/\.md$/, '.meta.json'));
    let meta = null;
    try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch { /* no meta */ }
    out.push({ caso: m[1], lens: m[2], rep: Number(m[3]), texto: fs.readFileSync(path.join(dir, f), 'utf8'), meta, falha: meta?.ok === false });
  }
  return out;
}

/** Simulation findings: files *.json ({lens:"SIM", case?, findings}) or *.md with a block. Always synthetic. */
export function lerSim(dir, casosIds = []) {
  const porCaso = new Map();
  for (const f of fs.readdirSync(dir).sort()) {
    if (!/\.(json|md)$/.test(f)) continue;
    const texto = fs.readFileSync(path.join(dir, f), 'utf8');
    let bloco = null, caso = null;
    if (f.endsWith('.json')) {
      try { const j = JSON.parse(texto); bloco = { findings: (j.findings || []).map(normalizeFinding) }; caso = j.case ?? null; } catch { /* ignore */ }
    } else bloco = extractBlock(texto);
    if (!bloco) continue;
    caso = caso || casosIds.find((id) => f.startsWith(id)) || 'E01';
    const lista = porCaso.get(caso) || [];
    lista.push(...bloco.findings.filter((x) => x.signal).map((x) => ({ ...x, synthetic: true })));
    porCaso.set(caso, lista);
  }
  return porCaso;
}

// ---------- full run ----------

const gruposDe = (g) => ({
  antigo: g.casos.filter((c) => (c.grupo || 'antigo') === 'antigo').map((c) => c.id),
  novo: g.casos.filter((c) => c.grupo === 'novo').map((c) => c.id),
  e01: g.casos.filter((c) => c.grupo === 'e01').map((c) => c.id),
});

function estatisticasPorGrupo(resultados, grupos) {
  const out = {};
  for (const [nome, ids] of Object.entries(grupos)) {
    if (!ids.length) continue;
    const e = estatisticaReps(resultados, ids);
    if (e.repeticoes) out[nome] = e;
  }
  const t = estatisticaReps(resultados);
  if (t.repeticoes) out.todos = t;
  return out;
}

function custoDe(respostas) {
  const c = { chamadas: 0, falhas: 0, usd: 0, tokens_in: 0, tokens_out: 0, minutos: 0 };
  for (const r of respostas) {
    const m = r.meta;
    if (!m) continue;
    c.chamadas++;
    if (m.ok === false) c.falhas++;
    c.usd += m.cost_usd || 0;
    c.tokens_in += (m.tokens?.input || 0) + (m.tokens?.cache_read || 0) + (m.tokens?.cache_creation || 0);
    c.tokens_out += m.tokens?.output || 0;
    c.minutos += (m.ms || 0) / 60000;
  }
  c.usd = Math.round(c.usd * 10000) / 10000;
  c.minutos = Math.round(c.minutos * 100) / 100;
  return c;
}

/**
 * Scores a run folder. `opts.sim` = folder with simulation findings (same contract), `opts.evidenceRule` = false
 * turns the evidence rule off (raw severity).
 */
export function pontuarRun(dir, opts = {}) {
  const gab = opts.gabarito || lerGabarito(opts.gabaritoPath);
  const evidenceRule = opts.evidenceRule !== false;
  const todas = lerRun(dir);
  // A failed call (meta ok:false) is not an empty answer: it leaves every denominator and marks the run partial.
  const respostas = todas.filter((r) => !r.falha);
  const falhas = todas.filter((r) => r.falha).map((r) => `${r.caso}-${r.lens}-r${r.rep}`);
  let esperadas = null;
  try { const rj = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8')); esperadas = rj.cases.length * rj.lenses.length * (rj.reps || 1); } catch { /* no run.json */ }
  const faltando = esperadas === null ? 0 : Math.max(0, esperadas - todas.length);
  const porId = new Map(gab.casos.map((c) => [c.id, c]));
  const grupos = gruposDe(gab);
  const sim = opts.sim ? lerSim(opts.sim, gab.casos.map((c) => c.id)) : null;

  const lensesPresentes = LENSES.filter((l) => respostas.some((r) => r.lens === l));
  const reps = [...new Set(respostas.map((r) => r.rep))].sort((a, b) => a - b);

  // per lens
  const porLente = {};
  for (const l of lensesPresentes) {
    const res = [];
    for (const r of respostas.filter((x) => x.lens === l)) {
      const caso = porId.get(r.caso);
      if (!caso) continue;
      const fnd = extractFindings(r.texto);
      const base = evidenceRule ? fnd : fnd && fnd.map((f) => ({ ...f, evidence: f.evidence || 'n/a' }));
      const p = pontuarCaso(caso, base, { lens: l });
      res.push({ ...p, rep: r.rep, controle: caso.esperados.length === 0 });
    }
    porLente[l] = { grupos: estatisticasPorGrupo(res, grupos), custo: custoDe(todas.filter((x) => x.lens === l)), resultados: res };
  }

  // union (deterministic) per repetition and case
  const uniao = [];
  const uniaoSim = [];
  const consolidados = {};
  for (const rep of reps) {
    const ids = [...new Set(respostas.filter((r) => r.rep === rep).map((r) => r.caso))];
    for (const id of ids) {
      const caso = porId.get(id);
      if (!caso) continue;
      const fontes = respostas.filter((r) => r.rep === rep && r.caso === id).map((r) => {
        const f = extractFindings(r.texto);
        return { source: r.lens, findings: f ? (evidenceRule ? f : f.map((x) => ({ ...x, evidence: x.evidence || 'n/a' }))) : [], valido: f !== null };
      });
      const algumValido = fontes.some((f) => f.valido);
      const cons = algumValido ? consolidar(fontes) : null;
      consolidados[`${id}-r${rep}`] = cons;
      uniao.push({ ...pontuarCaso(caso, cons, { lens: null }), rep, controle: caso.esperados.length === 0 });
      if (sim && sim.has(id)) {
        const comSim = consolidar([...fontes, { source: 'SIM', findings: sim.get(id) }]);
        uniaoSim.push({ ...pontuarCaso(caso, comSim, { lens: null }), rep, controle: caso.esperados.length === 0 });
      } else uniaoSim.push({ ...pontuarCaso(caso, cons, { lens: null }), rep, controle: caso.esperados.length === 0 });
    }
  }
  const out = {
    run: path.basename(path.resolve(dir)),
    repeticoes: reps,
    lentes: lensesPresentes,
    evidence_rule: evidenceRule,
    por_lente: Object.fromEntries(Object.entries(porLente).map(([l, v]) => [l, { grupos: v.grupos, custo: v.custo }])),
    uniao: { grupos: estatisticasPorGrupo(uniao, grupos), custo: custoDe(todas) },
    completude: { chamadas: todas.length, validas: respostas.length, falhas, nao_rodadas: faltando, valida: falhas.length === 0 && faltando === 0 },
    ablacao_e01: null,
    gate: null,
    _resultados: { por_lente: Object.fromEntries(Object.entries(porLente).map(([l, v]) => [l, v.resultados])), uniao, uniao_sim: uniaoSim },
    _consolidados: consolidados,
  };
  if (sim && grupos.e01.length) {
    const lentes = estatisticaReps(uniao, grupos.e01);
    const lentesSim = estatisticaReps(uniaoSim, grupos.e01);
    const perdidosLentes = uniao.filter((r) => grupos.e01.includes(r.id)).flatMap((r) => r.perdidos);
    out.ablacao_e01 = { lentes, lentes_simulacao: lentesSim, so_a_simulacao_achou: [...new Set(perdidosLentes)].filter((id) => !uniaoSim.filter((r) => grupos.e01.includes(r.id)).some((r) => r.perdidos.includes(id))) };
  }
  const todos = out.uniao.grupos.todos;
  if (todos) {
    const ok = todos.recall.media >= GATE.recall && (todos.precisao.media ?? 0) >= GATE.precisao;
    out.gate = { alvo: GATE, recall: todos.recall.media, precisao: todos.precisao.media, repeticoes: todos.repeticoes, veredito: !out.completude.valida ? 'invalido (rodada parcial: chamadas falhas ou nao rodadas)' : todos.repeticoes < GATE.reps ? 'inconclusivo (menos de 3 repeticoes)' : ok ? 'atingido' : 'nao atingido' };
  }
  return out;
}

// ---------- printing ----------

const f2 = (x) => (x === null || x === undefined ? '-' : x.toFixed(3));
const ms = (s) => `${f2(s.media)} ± ${f2(s.desvio)}`;

function linhaGrupo(rotulo, g) {
  if (!g) return null;
  const ctrl = g.controles.some((c) => c.total) ? g.controles.map((c) => `r${c.rep} ${c.limpos}/${c.total}`).join(', ') : 'n/a';
  return `| ${rotulo} | ${g.repeticoes} | ${ms(g.recall)} | ${ms(g.precisao)} | ${ms(g.severidade_igual)} | ${ctrl} |`;
}

export function formatarRelatorio(r) {
  const L = [];
  L.push(`# Eval score: ${r.run}`, '');
  L.push(`Repetitions: ${r.repeticoes.join(', ')} · lenses: ${r.lentes.join(', ')} · evidence rule: ${r.evidence_rule ? 'on' : 'off'}`, '');
  if (r.completude && !r.completude.valida) L.push(`**PARTIAL RUN, NOT VALID AS A MEASUREMENT:** ${r.completude.falhas.length} failed call(s)${r.completude.falhas.length ? ` (${r.completude.falhas.slice(0, 12).join(', ')}${r.completude.falhas.length > 12 ? ', ...' : ''})` : ''}, ${r.completude.nao_rodadas} call(s) never run. Failed calls are excluded from every denominator; redo them with run.mjs --resume.`, '');
  const cab = ['| Group | Reps | Recall | Precision P0/P1 | Equal severity | Clean controls |', '|---|---|---|---|---|---|'];
  const tab = (grupos) => ['antigo', 'novo', 'e01', 'todos'].map((n) => linhaGrupo(n, grupos[n])).filter(Boolean);
  L.push('## Union of lenses (deterministic dedup by signal + case)', '', ...cab, ...tab(r.uniao.grupos), '');
  if (r.gate) L.push(`Gate target (recall >= ${GATE.recall}, precision >= ${GATE.precisao}, ${GATE.reps} reps): recall ${f2(r.gate.recall)}, precision ${f2(r.gate.precisao)}, ${r.gate.repeticoes} rep(s): **${r.gate.veredito}**`, '');
  for (const l of r.lentes) {
    L.push(`## Lens ${l}`, '', ...cab, ...tab(r.por_lente[l].grupos), '');
  }
  if (r.ablacao_e01) {
    const a = r.ablacao_e01;
    L.push('## E01 ablation: lenses vs lenses + simulation', '', '| Arm | Reps | Recall | Precision P0/P1 |', '|---|---|---|---|',
      `| lenses | ${a.lentes.repeticoes} | ${ms(a.lentes.recall)} | ${ms(a.lentes.precisao)} |`,
      `| lenses + simulation | ${a.lentes_simulacao.repeticoes} | ${ms(a.lentes_simulacao.recall)} | ${ms(a.lentes_simulacao.precisao)} |`, '',
      `Found only with the simulation: ${a.so_a_simulacao_achou.join(', ') || '-'}`, '');
  }
  L.push('## Cost by lens', '', '| Lens | Calls | Failed | US$ | Tokens in | Tokens out | Minutes |', '|---|---|---|---|---|---|---|');
  for (const l of r.lentes) {
    const c = r.por_lente[l].custo;
    L.push(`| ${l} | ${c.chamadas} | ${c.falhas} | ${c.usd.toFixed(4)} | ${c.tokens_in} | ${c.tokens_out} | ${c.minutos.toFixed(2)} |`);
  }
  const t = r.uniao.custo;
  L.push(`| total | ${t.chamadas} | ${t.falhas} | ${t.usd.toFixed(4)} | ${t.tokens_in} | ${t.tokens_out} | ${t.minutos.toFixed(2)} |`, '');
  return L.join('\n');
}

export function gravarRelatorio(dir, r) {
  const { _resultados, _consolidados, ...limpo } = r;
  fs.writeFileSync(path.join(dir, 'score.json'), JSON.stringify({ ...limpo, por_caso: _resultados, consolidados: _consolidados }, null, 2));
  const md = formatarRelatorio(r);
  fs.writeFileSync(path.join(dir, 'score.md'), md);
  return md;
}

// ---------- CLI ----------

if (process.argv[1] && /score\.mjs$/.test(process.argv[1].replace(/\\/g, '/'))) {
  const argv = process.argv.slice(2);
  const arg = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };
  const dir = arg('score') || argv.find((a, i) => !a.startsWith('--') && !['--sim', '--score', '--gabarito'].includes(argv[i - 1]));
  if (!dir) { console.error('Usage: node evals/score.mjs <runDir> [--sim <dir>] [--no-evidence-rule] [--json]'); process.exit(2); }
  const r = pontuarRun(path.resolve(dir), { sim: arg('sim') ? path.resolve(arg('sim')) : null, evidenceRule: !argv.includes('--no-evidence-rule'), gabaritoPath: arg('gabarito') || undefined });
  const md = gravarRelatorio(path.resolve(dir), r);
  console.log(argv.includes('--json') ? JSON.stringify(r.gate ?? {}, null, 2) : md);
}
