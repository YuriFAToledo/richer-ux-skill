#!/usr/bin/env node
// Deterministic persona sampling. Traits are DRAWN IN CODE from a declared distribution, never invented by a
// model: the model only writes the wording of each persona afterwards. Same distribution + same seed = same output.
//
//   node scripts/sample-personas.mjs --distribution dist.json --n 4 --seed 42 [--out personas.json]
//   node scripts/sample-personas.mjs --print-example            # prints a generic example distribution
//
// Distribution file (JSON):
// {
//   "name": "reconciliation-analysts",
//   "base": { "role": "...", "goal": "...", "constraints": ["..."], "tools": ["..."], "start_point": "..." },
//   "traits": { "familiarity": { "low": 0.3, "medium": 0.5, "high": 0.2 }, "<trait>": { "<value>": <weight> } },
//   "perturbations": ["hurry", "interruption", ...],      // pool; optional
//   "perturbations_per_persona": 2                         // optional, default 2
// }
// Weights come from real data (usage logs, interviews, tickets). Weights need not sum to 1.

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

export const PERTURBATIONS = ['hurry', 'interruption', 'double-click', 'typo', 'distrust', 'low-familiarity', 'short-memory'];
export const LABEL = 'synthetic · confirm with real user';
export const AGENT_RESTRICTIONS = [
  'does not read source code or hidden DOM',
  'uses no direct URL: starts from the initial page and navigates through the UI',
  'has a step ceiling; a loop counts as a blocker, not as timing data',
  'write requests are blocked by the harness',
];

export const EXAMPLE_DISTRIBUTION = {
  name: 'customer-reconciliation-analysts',
  base: {
    role: 'finance analyst who reconciles customer balances before month end',
    goal: 'find the customer holding most of the open balance and check it against the ledger',
    constraints: ['month-end deadline', 'opens the screen several times a day in the last week'],
    tools: ['desktop browser', 'spreadsheet for cross-checking'],
    start_point: 'the main list with the company already chosen and nothing searched yet',
  },
  traits: {
    familiarity: { low: 0.25, medium: 0.5, high: 0.25 },
    patience_with_waiting: { low: 0.4, medium: 0.4, high: 0.2 },
    reads_tooltips: { yes: 0.35, no: 0.65 },
    domain_knowledge: { basic: 0.3, solid: 0.7 },
  },
  perturbations: PERTURBATIONS,
  perturbations_per_persona: 2,
};

// ---------- PRNG ----------

/** mulberry32: small, fast, well-known 32-bit PRNG. Returns a function giving floats in [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Accepts an integer or any string; strings are hashed (FNV-1a) to 32 bits. */
export function seedToUint32(seed) {
  if (Number.isInteger(seed)) return seed >>> 0;
  const s = String(seed);
  if (/^-?\d+$/.test(s)) return Number(s) >>> 0;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function weightedPick(weights, rand) {
  const entries = Object.entries(weights);
  if (!entries.length) throw new Error('empty weight table');
  let total = 0;
  for (const [k, w] of entries) {
    if (typeof w !== 'number' || !(w >= 0) || !Number.isFinite(w)) throw new Error(`weight for "${k}" must be a non-negative number`);
    total += w;
  }
  if (!(total > 0)) throw new Error('weights sum to zero');
  let x = rand() * total;
  for (const [k, w] of entries) {
    if (x < w) return k;
    x -= w;
  }
  return entries[entries.length - 1][0];
}

function shuffleTake(pool, count, rand) {
  const a = [...pool];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, count).sort((x, y) => PERTURBATIONS.indexOf(x) - PERTURBATIONS.indexOf(y));
}

export function validateDistribution(d) {
  const problems = [];
  if (!d || typeof d !== 'object') return ['distribution must be an object'];
  const b = d.base;
  if (!b || typeof b !== 'object') problems.push('base is required');
  else {
    for (const k of ['role', 'goal', 'start_point']) if (typeof b[k] !== 'string' || !b[k].trim()) problems.push(`base.${k} is required`);
    for (const k of ['constraints', 'tools']) if (b[k] !== undefined && !Array.isArray(b[k])) problems.push(`base.${k} must be an array`);
  }
  if (!d.traits || typeof d.traits !== 'object' || !Object.keys(d.traits).length) problems.push('traits needs at least one trait');
  else {
    for (const [t, table] of Object.entries(d.traits)) {
      try {
        weightedPick(table, () => 0);
      } catch (e) {
        problems.push(`traits.${t}: ${e.message}`);
      }
    }
  }
  if (d.perturbations !== undefined) {
    if (!Array.isArray(d.perturbations)) problems.push('perturbations must be an array');
    else for (const p of d.perturbations) if (!PERTURBATIONS.includes(p)) problems.push(`unknown perturbation "${p}"`);
  }
  return problems;
}

export function distributionName(d) {
  return d.name || `sha256:${createHash('sha256').update(JSON.stringify(d)).digest('hex').slice(0, 12)}`;
}

/** Draw n personas. Pure function of (distribution, n, seed). */
export function samplePersonas(distribution, n, seed) {
  const problems = validateDistribution(distribution);
  if (problems.length) throw new Error(`invalid distribution: ${problems.join('; ')}`);
  if (!Number.isInteger(n) || n < 1 || n > 100) throw new Error('n must be an integer between 1 and 100');
  const rand = mulberry32(seedToUint32(seed));
  const pool = distribution.perturbations && distribution.perturbations.length ? distribution.perturbations : PERTURBATIONS;
  const perPersona = Math.min(distribution.perturbations_per_persona ?? 2, pool.length);
  const name = distributionName(distribution);
  const personas = [];
  for (let i = 0; i < n; i++) {
    const traits = {};
    for (const [t, table] of Object.entries(distribution.traits)) traits[t] = weightedPick(table, rand);
    const perturbations = shuffleTake(pool, perPersona, rand);
    const b = distribution.base;
    personas.push({
      id: `P-${i + 1}`,
      anchored_in: `distribution:${name}`,
      role: b.role,
      goal: b.goal,
      constraints: b.constraints ?? [],
      familiarity: traits.familiarity ?? b.familiarity ?? 'unspecified',
      tools: b.tools ?? [],
      start_point: b.start_point,
      sampled_traits: traits,
      sampling: { method: 'drawn', seed, draw: i, distribution: name },
      perturbations,
      modes: ['normal', 'failure-hunter'],
      agent_restrictions: AGENT_RESTRICTIONS,
      label: LABEL,
    });
  }
  return personas;
}

// ---------- CLI ----------

function parse(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--print-example') o.printExample = true;
    else if (a === '--help') o.help = true;
    else if (['--distribution', '--n', '--seed', '--out'].includes(a)) {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      o[a.slice(2)] = v;
    } else throw new Error(`unknown argument ${a}`);
  }
  return o;
}

export function main(argv = process.argv.slice(2)) {
  try {
    const o = parse(argv);
    if (o.help || argv.length === 0) {
      console.log('usage: node scripts/sample-personas.mjs --distribution dist.json --n <count> --seed <int|string> [--out file]\n       node scripts/sample-personas.mjs --print-example');
      return 0;
    }
    if (o.printExample) {
      console.log(JSON.stringify(EXAMPLE_DISTRIBUTION, null, 2));
      return 0;
    }
    if (o.seed === undefined) throw new Error('--seed is required (the seed is recorded in every persona so the draw can be replayed)');
    const dist = o.distribution ? JSON.parse(readFileSync(o.distribution, 'utf8')) : EXAMPLE_DISTRIBUTION;
    const seed = /^-?\d+$/.test(o.seed) ? Number(o.seed) : o.seed;
    const out = { seed, distribution: distributionName(dist), personas: samplePersonas(dist, Number(o.n ?? 4), seed) };
    const text = JSON.stringify(out, null, 2) + '\n';
    if (o.out) writeFileSync(o.out, text, 'utf8');
    else process.stdout.write(text);
    return 0;
  } catch (e) {
    console.error(`sample-personas: ${e.message}`);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exit(main());
}
