import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate } from './helpers/mini-schema.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => readFileSync(path.join(ROOT, ...p), 'utf8');
const json = (...p) => JSON.parse(read(...p));

const AGENTS = [
  'ux-audience', 'ux-journey', 'ux-criteria-writer',
  'ux-lens-l1-heuristics', 'ux-lens-l2-action-error', 'ux-lens-l3-cognitive-load', 'ux-lens-l4-journey-flow',
  'ux-lens-l5-states', 'ux-lens-l6-language', 'ux-lens-l7-accessibility', 'ux-lens-l8-data',
  'ux-persona-sim', 'ux-consolidator',
];
const LENS_AGENTS = AGENTS.filter((a) => a.startsWith('ux-lens-'));
const COMMANDS = ['ux-journey', 'ux-review', 'ux-sustain'];
const STAGES = ['00-audience', '10-journey', '20-criteria', '30-confirm', '40-collect', '50-review', '55-simulate', '60-consolidate', '70-sustain'];
const TOOLS = new Set(['Read', 'Grep', 'Glob', 'Write', 'Edit', 'Bash']);
const MODELS = new Set(['sonnet', 'opus', 'haiku', 'inherit']);

/** Parse the frontmatter block into {key: value}; fails the test on shapes real YAML would reject. */
function frontmatter(file, text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  assert.ok(m, `${file}: missing frontmatter`);
  const out = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    assert.ok(kv, `${file}: frontmatter line is not key: value: "${line}"`);
    let v = kv[2].trim();
    const quoted = /^"(.*)"$/.exec(v);
    if (quoted) {
      assert.ok(!/(^|[^\\])"/.test(quoted[1]), `${file}: unescaped quote inside ${kv[1]}`);
      v = quoted[1];
    } else {
      assert.ok(!/: /.test(v) && !/^[>|]/.test(v), `${file}: ${kv[1]} contains ": " and must be double-quoted`);
    }
    out[kv[1]] = v;
  }
  return { data: out, body: text.slice(m[0].length) };
}

function jsonFences(text) {
  return [...text.matchAll(/```json\r?\n([\s\S]*?)```/g)].map((m) => m[1].trim());
}

// ---------- agents ----------

test('exactly the thirteen agents exist, one file each', () => {
  const files = readdirSync(path.join(ROOT, 'agents')).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, '')).sort();
  assert.deepEqual(files, [...AGENTS].sort());
});

for (const name of AGENTS) {
  test(`agent ${name}: valid Claude Code frontmatter`, () => {
    const { data, body } = frontmatter(`agents/${name}.md`, read('agents', `${name}.md`));
    assert.equal(data.name, name, 'name must equal the file name');
    assert.ok(data.description && data.description.length >= 40 && data.description.length <= 1024, 'description 40..1024 chars');
    assert.ok(data.tools, 'tools is required');
    for (const t of data.tools.split(',').map((x) => x.trim())) assert.ok(TOOLS.has(t), `unknown tool ${t}`);
    assert.ok(MODELS.has(data.model), `model must be one of ${[...MODELS]}`);
    assert.ok(body.trim().length > 800, 'body is substantial');
    assert.match(body, /--lang pt-BR\|en/, 'documents --lang pt-BR|en');
    assert.match(body, /default pt-BR/i, 'pt-BR is the default language');
  });

  test(`agent ${name}: every plugin path it references exists`, () => {
    const text = read('agents', `${name}.md`);
    for (const m of text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([A-Za-z0-9_./-]+)/g)) {
      const rel = m[1].replace(/[.,;:)`]+$/, '');
      if (/[<*]/.test(rel)) continue;
      assert.ok(existsSync(path.join(ROOT, rel)), `${name} references missing path ${rel}`);
    }
  });
}

for (const name of LENS_AGENTS) {
  test(`lens ${name}: read-only, tied to the catalog, JSON contract`, () => {
    const { data, body } = frontmatter(`agents/${name}.md`, read('agents', `${name}.md`));
    assert.equal(data.tools, 'Read, Grep, Glob', 'lenses are read-only');
    assert.match(body, /catalog\/signals\.json/, 'must reference catalog/signals.json');
    assert.match(body, /catalog\/lenses\.json/, 'must reference catalog/lenses.json');
    assert.match(body, /two passes/i);
    assert.match(body, /Evidence required for this lens/);
    assert.match(body, /Do NOT read other lenses/);
    const lensId = /ux-lens-(l\d)-/.exec(name)[1].toUpperCase();
    assert.match(body, new RegExp(`whose \`lens\` is \`?${lensId}\`?`), `names its own lens id ${lensId}`);
    const blocks = jsonFences(body);
    assert.ok(blocks.length >= 1, 'has a JSON example block');
    const sample = JSON.parse(blocks[blocks.length - 1]);
    assert.equal(sample.lens, lensId);
    const schema = json('schemas', 'finding.schema.json');
    assert.deepEqual(validate(schema, sample), [], 'the sample block validates against finding.schema.json');
  });
}

test('only L1 may cite any signal; the other lenses must report only their own', () => {
  for (const name of LENS_AGENTS) {
    const body = read('agents', `${name}.md`);
    if (name === 'ux-lens-l1-heuristics') {
      assert.match(body, /ANY signal id/);
      assert.match(body, /converges_with/);
    } else {
      assert.match(body, /Report only signals whose `lens` is/);
    }
  }
});

test('lens agent names match catalog/lenses.json', () => {
  if (!existsSync(path.join(ROOT, 'catalog', 'lenses.json'))) return;
  const lenses = json('catalog', 'lenses.json');
  for (const l of lenses) {
    if (l.id === 'journey') assert.equal(l.agent, 'ux-journey');
    else assert.ok(LENS_AGENTS.includes(l.agent), `catalog agent ${l.agent} exists`);
  }
  for (const a of LENS_AGENTS) assert.ok(lenses.some((l) => l.agent === a), `${a} is listed in catalog/lenses.json`);
});

test('persona simulator carries the protocol guards', () => {
  const body = read('agents', 'ux-persona-sim.md');
  for (const needle of [
    'failure-hunter', 'normal mode', 'direct URL', 'step ceiling', 'synthetic · confirm with real user',
    'read-only', 'evidence_dir', 'sim/playwright/harness.mjs', 'Proportionality gate', 'persona.schema.json',
    'hurry', 'interruption', 'double-click', 'typo', 'distrust', 'low-familiarity', 'short-memory',
  ]) assert.ok(body.includes(needle), `ux-persona-sim must mention "${needle}"`);
  const { data } = frontmatter('agents/ux-persona-sim.md', read('agents', 'ux-persona-sim.md'));
  assert.ok(data.tools.includes('Bash'), 'needs Bash to run the harness');
  assert.ok(!/Edit/.test(data.tools));
});

test('consolidator carries severity, confidence, evidence rule and destinations', () => {
  const body = read('agents', 'ux-consolidator.md');
  for (const needle of [
    'blind', '(a)', '(f)', 'C1', 'C2', 'C3', 'C4', 'reproducible evidence', 'new-criterion', 'regression-cell', 'human-question',
    'REPORT.md', 'KANBAN.md', 'findings.json', 'cells.json', 'reopen_requested', 'Given / When / Then', 'informative',
  ]) assert.ok(body.includes(needle), `ux-consolidator must mention "${needle}"`);
  const { data } = frontmatter('agents/ux-consolidator.md', read('agents', 'ux-consolidator.md'));
  assert.ok(!/Bash|Edit/.test(data.tools), 'consolidator does not run commands');
});

test('criteria writer ties every criterion to the criterion schema and forbids self-confirmation', () => {
  const body = read('agents', 'ux-criteria-writer.md');
  assert.match(body, /criterion\.schema\.json/);
  assert.match(body, /Never mark a criterion confirmed yourself/);
  assert.match(body, /At least one signal|One signal at least/i);
  const sample = JSON.parse(jsonFences(body).pop());
  const schema = json('schemas', 'criterion.schema.json');
  for (const c of sample.criteria) assert.deepEqual(validate(schema, c), []);
});

// ---------- commands ----------

test('exactly the three commands exist', () => {
  const files = readdirSync(path.join(ROOT, 'commands')).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, '')).sort();
  assert.deepEqual(files, [...COMMANDS].sort());
});

for (const name of COMMANDS) {
  test(`command ${name}: valid frontmatter and references`, () => {
    const text = read('commands', `${name}.md`);
    const { data, body } = frontmatter(`commands/${name}.md`, text);
    assert.ok(data.description && data.description.length >= 30);
    assert.ok(data['argument-hint'], 'argument-hint present');
    assert.match(body, /\$ARGUMENTS/);
    assert.match(body, /--lang/);
    assert.match(body, /skills\/richer-ux\/SKILL\.md/);
    for (const m of text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([A-Za-z0-9_./-]+)/g)) {
      const rel = m[1].replace(/[.,;:)`]+$/, '');
      if (/[<*]/.test(rel)) continue;
      assert.ok(existsSync(path.join(ROOT, rel)), `${name} references missing path ${rel}`);
    }
  });
}

test('ux-review documents its flags and the single reopen', () => {
  const { data, body } = frontmatter('commands/ux-review.md', read('commands', 'ux-review.md'));
  for (const f of ['--level', '--profile', '--lang', '--url', '--diff']) {
    assert.ok(data['argument-hint'].includes(f), `argument-hint lists ${f}`);
    assert.ok(body.includes(f), `body explains ${f}`);
  }
  assert.match(body, /once/);
  assert.match(body, /outside any git repository/);
});

test('every agent the commands call exists', () => {
  for (const name of COMMANDS) {
    for (const m of read('commands', `${name}.md`).matchAll(/`(ux-[a-z0-9-]+)`/g)) {
      if (m[1].startsWith('ux-journey') && COMMANDS.includes(m[1]) && m[1] !== 'ux-journey') continue;
      if (COMMANDS.includes(m[1]) && !AGENTS.includes(m[1])) continue; // a command name, not an agent
      assert.ok(AGENTS.includes(m[1]), `${name} calls unknown agent ${m[1]}`);
    }
  }
});

// ---------- skill and stages ----------

test('skill frontmatter, triggers and stage files', () => {
  const { data, body } = frontmatter('skills/richer-ux/SKILL.md', read('skills', 'richer-ux', 'SKILL.md'));
  assert.equal(data.name, 'richer-ux');
  assert.ok(data.description.length <= 1024);
  for (const kw of ['screen', 'journey', 'acceptance criteria', 'review', 'simulat', 'sustain']) {
    assert.ok(data.description.toLowerCase().includes(kw), `description should trigger on "${kw}"`);
  }
  for (const s of STAGES) {
    const file = path.join('skills', 'richer-ux', 'stages', `${s}.md`);
    assert.ok(existsSync(path.join(ROOT, file)), `${file} exists`);
    assert.ok(body.includes(`${s}.md`), `SKILL.md links ${s}.md`);
    assert.match(read(file), /^# Stage \d\d/, `${file} starts with a stage heading`);
  }
  const stages = readdirSync(path.join(ROOT, 'skills', 'richer-ux', 'stages')).map((f) => f.replace(/\.md$/, '')).sort();
  assert.deepEqual(stages, [...STAGES].sort());
});

// ---------- data files ----------

test('schemas and profiles parse and agree with each other', () => {
  for (const f of ['finding', 'criterion', 'persona', 'report-frontmatter']) {
    const s = json('schemas', `${f}.schema.json`);
    assert.equal(s.$schema, 'https://json-schema.org/draft/2020-12/schema');
  }
  const def = json('profiles', 'default.json');
  assert.deepEqual(Object.keys(def.levels), ['N1', 'N2', 'N3']);
  assert.equal(def.confirmation.deadline_business_days, 2);
  assert.equal(def.confirmation.n1_conductor_may_confirm_with_citation, true);
  assert.equal(def.gates.mode, 'informative');
  assert.equal(def.gates.activation.recall_min, 0.85);
  assert.equal(def.gates.activation.precision_min, 0.8);
  assert.equal(def.gates.activation.repetitions, 3);
  for (const p of ['poc', 'product', 'core-fiscal']) {
    assert.equal(def.gates.profiles[p].mode, 'informative', `${p} is informative`);
    assert.ok(def.gates.profiles[p].activation, `${p} has activation`);
  }
  assert.equal(def.gates.profiles['core-fiscal'].activation.exception.min_confidence, 'C3');
  assert.deepEqual(def.risk_modifier.effects.lenses_required, ['L2']);
  assert.equal(def.risk_modifier.effects.p0_blocks_only_when_gate_active, true);
  for (const lv of Object.values(def.levels)) {
    for (const l of lv.lenses) assert.ok(/^L[1-8]$/.test(l));
    assert.ok(lv.estimated_cost.tokens_millions.length === 2 && lv.estimated_cost.minutes.length === 2);
    assert.ok(lv.sustain.cadence && lv.real_human.kind && lv.simulation.role);
  }
  assert.deepEqual(def.levels.N1.lenses, ['L4', 'L5', 'L6']);
  assert.deepEqual(def.levels.N2.lenses, ['L1', 'L2', 'L4', 'L5', 'L6', 'L7']);
  assert.equal(def.levels.N3.lenses.length, 8);
  const house = json('profiles', 'example-house.json');
  assert.equal(house.extends, 'default');
  assert.ok(house.house_signals.length >= 2);
  for (const s of house.house_signals) {
    assert.match(s.id, /^HOUSE-\d+$/);
    assert.match(s.lens, /^L[1-8]$/);
    for (const k of ['title', 'check', 'fix', 'evidence']) assert.ok(s[k].en && s[k]['pt-BR'], `${s.id}.${k} is bilingual`);
  }
});

test('sim README documents the safety rules the harness enforces', () => {
  const text = read('sim', 'playwright', 'README.md');
  for (const needle of ['POST', 'PUT', 'PATCH', 'DELETE', '--allow-read-post', '--allow-goto', 'outside any git repository', 'RICHER_UX_PLAYWRIGHT', '--max-steps']) {
    assert.ok(text.includes(needle), `README mentions ${needle}`);
  }
});
