import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK_CATALOG = join(root, 'scripts', 'check-catalog.mjs');
const CHECK_I18N = join(root, 'scripts', 'check-i18n.mjs');

const bi = (en, pt) => ({ en, 'pt-BR': pt });

const validLenses = () => [
  ...['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8', 'journey'].map((id) => ({
    id,
    slug: id.toLowerCase(),
    name: bi(`Lens ${id}`, `Lente ${id}`),
    question: bi('Question?', 'Pergunta?'),
    evidence: bi('Evidence', 'Evidência'),
    agent: id === 'journey' ? 'ux-journey' : `ux-lens-${id.toLowerCase()}`,
  })),
];

const validSignal = (over = {}) => ({
  id: 'UX-EST-1',
  lens: 'L5',
  severity: 'P1',
  title: bi('Title', 'Título'),
  check: bi('Check', 'Verificação'),
  fix: bi('Fix', 'Correção'),
  evidence: bi('Evidence', 'Evidência'),
  sources: ['nng-heuristics#1'],
  since: '0.1.0',
  ...over,
});

const SOURCES_MD = '# Sources\n\n## nng-heuristics\n- Work (en): x\n- Link: https://example.org/a\n';

function makeFixture({ signals = [validSignal()], lenses = validLenses(), sources = SOURCES_MD } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'richer-ux-catalog-'));
  writeFileSync(join(dir, 'signals.json'), JSON.stringify(signals, null, 2));
  writeFileSync(join(dir, 'lenses.json'), JSON.stringify(lenses, null, 2));
  writeFileSync(join(dir, 'sources.md'), sources);
  return dir;
}

function run(script, dir) {
  const r = spawnSync(process.execPath, [script, '--dir', dir], { encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

function withFixture(opts, fn) {
  const dir = makeFixture(opts);
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('check-catalog: valid fixture passes', () => {
  withFixture({}, (dir) => {
    const r = run(CHECK_CATALOG, dir);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /ok/);
  });
});

test('check-catalog: duplicate id fails with the offending line', () => {
  withFixture({ signals: [validSignal(), validSignal()] }, (dir) => {
    const r = run(CHECK_CATALOG, dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /signals\.json\[UX-EST-1\] id: duplicado/);
  });
});

test('check-catalog: unknown lens fails', () => {
  withFixture({ signals: [validSignal({ lens: 'L9' })] }, (dir) => {
    const r = run(CHECK_CATALOG, dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /lens: "L9" não existe/);
  });
});

test('check-catalog: severity outside P0..P3 fails', () => {
  withFixture({ signals: [validSignal({ severity: 'P4' })] }, (dir) => {
    const r = run(CHECK_CATALOG, dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /severity: "P4"/);
  });
});

test('check-catalog: source key missing from sources.md fails', () => {
  withFixture({ signals: [validSignal({ sources: ['nao-existe#2'] })] }, (dir) => {
    const r = run(CHECK_CATALOG, dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /"nao-existe#2" não existe em sources\.md/);
  });
});

test('check-catalog: empty sources array and missing required field fail', () => {
  const broken = validSignal({ sources: [] });
  delete broken.fix;
  withFixture({ signals: [broken] }, (dir) => {
    const r = run(CHECK_CATALOG, dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /sources: deve ser um array não vazio/);
    assert.match(r.out, /fix: ausente/);
  });
});

test('check-catalog: lens list without a required lens fails', () => {
  withFixture({ lenses: validLenses().filter((l) => l.id !== 'L3') }, (dir) => {
    const r = run(CHECK_CATALOG, dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /lente L3 ausente/);
  });
});

test('check-catalog: source entry without link fails', () => {
  withFixture({ sources: '## nng-heuristics\n- Work (en): x\n' }, (dir) => {
    const r = run(CHECK_CATALOG, dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /sources\.md\[nng-heuristics\]: falta a linha/);
  });
});

test('check-catalog: invalid JSON fails', () => {
  withFixture({}, (dir) => {
    writeFileSync(join(dir, 'signals.json'), '{ not json');
    const r = run(CHECK_CATALOG, dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /signals\.json: JSON inválido/);
  });
});

test('check-i18n: valid fixture passes', () => {
  withFixture({}, (dir) => {
    const r = run(CHECK_I18N, dir);
    assert.equal(r.code, 0, r.out);
  });
});

test('check-i18n: missing pt-BR in a signal fails', () => {
  const s = validSignal({ check: { en: 'Check only' } });
  withFixture({ signals: [s] }, (dir) => {
    const r = run(CHECK_I18N, dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /signals\.json\[UX-EST-1\] check\.pt-BR: ausente ou vazio/);
  });
});

test('check-i18n: empty en in a signal fails', () => {
  const s = validSignal({ title: bi('   ', 'Título') });
  withFixture({ signals: [s] }, (dir) => {
    const r = run(CHECK_I18N, dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /title\.en: ausente ou vazio/);
  });
});

test('check-i18n: lens without pt-BR fails', () => {
  const lenses = validLenses();
  lenses[2] = { ...lenses[2], question: { en: 'Only English?' } };
  withFixture({ lenses }, (dir) => {
    const r = run(CHECK_I18N, dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /lenses\.json\[L3\] question\.pt-BR/);
  });
});

const LEGACY = {
  PESQ: 3, JORN: 3, IA: 4, FLUXO: 5, FORM: 8, EST: 6, HIER: 4, A11Y: 8, COPY: 5, DADOS: 5,
};

test('real catalog: both checks pass and every legacy signal id is present', () => {
  const dir = join(root, 'catalog');
  assert.equal(run(CHECK_CATALOG, dir).code, 0);
  assert.equal(run(CHECK_I18N, dir).code, 0);
  const ids = new Set(JSON.parse(readFileSync(join(dir, 'signals.json'), 'utf8')).map((s) => s.id));
  for (const [prefix, n] of Object.entries(LEGACY)) {
    for (let i = 1; i <= n; i += 1) assert.ok(ids.has(`UX-${prefix}-${i}`), `falta UX-${prefix}-${i}`);
  }
});
